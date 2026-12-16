import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PaginatedEntityPageControllerParams } from '@/hooks/paginatedEntityPageControllerTypes';
import { getDisplayName } from '@/lib/display-name';
import { runGuardedPaginatedPageLoad } from '@/lib/supabase/paginatedRpcHelpers';
import { buildTeacherDetailPath } from '@/lib/teachers/teacherDetailTabsHelpers';
import { executeTeachersPageLoad } from '@/lib/teachers/teachersPageControllerHelpers';
import { buildTeachersColumns } from '@/lib/teachers/teachersTableColumns';
import type { TeacherWithLessonTypes } from '@/types/teachers';

export function useTeachersPageController(params: PaginatedEntityPageControllerParams) {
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
	const [teachers, setTeachers] = useState<TeacherWithLessonTypes[]>([]);
	const [teacherFormDialog, setTeacherFormDialog] = useState<{
		open: boolean;
		teacher: TeacherWithLessonTypes | null;
	}>({ open: false, teacher: null });
	const loadSeqRef = useRef(0);

	const loadTeachers = useCallback(async () => {
		await runGuardedPaginatedPageLoad({
			loadSeqRef,
			setLoading,
			setRows: setTeachers,
			setTotalCount,
			execute: (isCurrent) =>
				executeTeachersPageLoad({
					hasAccess,
					limit: rowsPerPage,
					offset: (currentPage - 1) * rowsPerPage,
					search: debouncedSearchQuery || null,
					status: statusFilter ?? 'all',
					lessonTypeId: selectedLessonTypeId,
					sortColumn,
					sortDirection,
					isCurrent,
				}),
		});
	}, [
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
		if (!authLoading) {
			void loadTeachers();
		}
	}, [authLoading, loadTeachers]);

	const columns = useMemo(() => buildTeachersColumns(), []);

	const handleEdit = useCallback(
		(teacher: TeacherWithLessonTypes) => {
			navigate(buildTeacherDetailPath(teacher.user_id));
		},
		[navigate],
	);

	const handleCreate = useCallback(() => {
		setTeacherFormDialog({ open: true, teacher: null });
	}, []);

	return {
		teachers,
		columns,
		teacherFormDialog,
		setTeacherFormDialog,
		loadTeachers,
		handleEdit,
		handleCreate,
		getDisplayName,
	};
}
