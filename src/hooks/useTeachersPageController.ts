import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PaginatedEntityPageControllerParams } from '@/hooks/paginatedEntityPageControllerTypes';
import { getDisplayName } from '@/lib/display-name';
import { buildTeacherDetailPath } from '@/lib/teachers/teacherDetailTabsHelpers';
import { applyTeachersPageLoadOutcome, executeTeachersPageLoad } from '@/lib/teachers/teachersPageControllerHelpers';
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

	const loadTeachers = useCallback(async () => {
		setLoading(true);
		const shouldStopLoading = applyTeachersPageLoadOutcome(
			await executeTeachersPageLoad({
				hasAccess,
				limit: rowsPerPage,
				offset: (currentPage - 1) * rowsPerPage,
				search: debouncedSearchQuery || null,
				status: statusFilter ?? 'all',
				lessonTypeId: selectedLessonTypeId,
				sortColumn,
				sortDirection,
			}),
			setTeachers,
			setTotalCount,
		);
		if (shouldStopLoading) {
			setLoading(false);
		}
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
