import { useCallback, useEffect, useRef, useState } from 'react';
import type { PaginatedEntityPageControllerParams } from '@/hooks/paginatedEntityPageControllerTypes';
import { buildStudentDetailPath } from '@/lib/students/studentDetailTabsHelpers';
import { executeStudentsPageLoad } from '@/lib/students/studentsPageControllerHelpers';
import { buildStudentColumns } from '@/lib/students/studentsTableColumns';
import { runGuardedPaginatedPageLoad } from '@/lib/supabase/paginatedRpcHelpers';
import type { StudentWithAgreements } from '@/types/students';

export function useStudentsPageController(params: PaginatedEntityPageControllerParams) {
	const {
		authLoading,
		hasAccess,
		navigate,
		currentPage,
		rowsPerPage,
		debouncedSearchQuery,
		statusFilter,
		selectedLessonTypeId,
		sortColumn,
		sortDirection,
		setLoading,
		setTotalCount,
	} = params;
	const [students, setStudents] = useState<StudentWithAgreements[]>([]);
	const loadSeqRef = useRef(0);

	const loadStudents = useCallback(async () => {
		await runGuardedPaginatedPageLoad({
			loadSeqRef,
			setLoading,
			setRows: setStudents,
			setTotalCount,
			execute: (isCurrent) =>
				executeStudentsPageLoad({
					authLoading,
					hasAccess,
					limit: rowsPerPage,
					offset: (currentPage - 1) * rowsPerPage,
					search: debouncedSearchQuery,
					statusFilter,
					lessonTypeId: selectedLessonTypeId,
					sortColumn,
					sortDirection,
					isCurrent,
				}),
		});
	}, [
		authLoading,
		hasAccess,
		rowsPerPage,
		currentPage,
		debouncedSearchQuery,
		statusFilter,
		selectedLessonTypeId,
		sortColumn,
		sortDirection,
		setLoading,
		setTotalCount,
	]);

	useEffect(() => {
		void loadStudents();
	}, [loadStudents]);

	const handleEdit = useCallback(
		(student: StudentWithAgreements) => {
			navigate(buildStudentDetailPath(student.user_id));
		},
		[navigate],
	);

	const columns = buildStudentColumns(navigate);

	return {
		students,
		columns,
		handleEdit,
		loadStudents,
	};
}
