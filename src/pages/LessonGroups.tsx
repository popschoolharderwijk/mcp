import { Navigate, useNavigate } from 'react-router-dom';
import { LessonGroupCloseDialog, LessonGroupsTable } from '@/components/lesson-groups/LessonGroupsTable';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useLessonGroupsPageController } from '@/hooks/useLessonGroupsPageController';
import {
	resolveLessonGroupsPageAccess,
	resolveLessonGroupsPageView,
} from '@/lib/lesson-groups/lessonGroupsPageViewHelpers';

export default function LessonGroups() {
	const { isAdmin, isSiteAdmin, isPrivileged, isTeacher, isLoading } = useAuth();
	const { canView, canEdit } = resolveLessonGroupsPageAccess(isAdmin, isSiteAdmin, isPrivileged, isTeacher);
	const pageView = resolveLessonGroupsPageView(isLoading, canView);

	const navigate = useNavigate();
	const { rows, loading, search, setSearch, closeDialog, setCloseDialog, confirmClose } =
		useLessonGroupsPageController({ isLoading, canView });

	if (isLoading) return <PageSkeleton variant="header-and-cards" />;
	if (pageView === 'redirect') return <Navigate to="/" replace />;

	return (
		<div>
			<LessonGroupsTable
				rows={rows}
				loading={loading}
				search={search}
				onSearchChange={setSearch}
				canEdit={canEdit}
				navigate={navigate}
				onCloseRequest={setCloseDialog}
			/>
			<LessonGroupCloseDialog
				scheduledClass={closeDialog}
				onOpenChange={(open) => {
					if (!open) setCloseDialog(null);
				}}
				onConfirm={confirmClose}
			/>
		</div>
	);
}
