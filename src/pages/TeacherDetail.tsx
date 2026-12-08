import { Navigate } from 'react-router-dom';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { UserPageHeader } from '@/components/ui/user-page-header';
import { useTeacherDetailPage } from '@/hooks/useTeacherDetailPage';
import { getDisplayName } from '@/lib/display-name';
import { resolvePersonDetailPageShellClass } from '@/lib/profile/personDetailTabsHelpers';
import { resolveTeacherDetailScreen } from '@/lib/teachers/teacherDetailPageShellHelpers';
import { TeacherDetailTabs } from '@/pages/teacher-detail/TeacherDetailTabs';

export default function TeacherDetail() {
	const page = useTeacherDetailPage();
	const screen = resolveTeacherDetailScreen({
		tabRedirectTo: page.tabRedirectTo,
		pageGate: page.pageGate,
		targetTeacherUserId: page.targetTeacherUserId,
		teacherProfile: page.teacherProfile,
	});

	if (screen.kind === 'navigate') return <Navigate to={screen.to} replace />;
	if (screen.kind === 'loading') return <PageSkeleton variant="header-and-tabs" />;

	return (
		<div className={resolvePersonDetailPageShellClass(page.activeTab)}>
			<UserPageHeader profile={screen.teacherProfile} />
			<TeacherDetailTabs
				targetTeacherUserId={screen.targetTeacherUserId}
				teacherProfile={screen.teacherProfile}
				lessonTypesCount={page.lessonTypesCount}
				agreementsCount={page.agreementsCount}
				availabilityCount={page.availabilityCount}
				canAccess={page.canAccess}
				includeAgenda={page.includeAgenda}
				includeDanger={page.includeDanger}
				activeTab={page.activeTab}
				onTabChange={page.onTabChange}
				onProfileUpdate={page.onProfileUpdate}
				onLessonTypesMutated={page.onLessonTypesMutated}
				onAvailabilityMutated={page.onAvailabilityMutated}
				onDeleteClick={() => page.setDeleteDialogOpen(true)}
			/>
			<ConfirmDeleteDialog
				open={page.deleteDialogOpen}
				onOpenChange={(open) => {
					if (!open) page.setDeleteDialogOpen(false);
				}}
				title="Docent verwijderen"
				description={
					<>
						Weet je zeker dat je <strong>{getDisplayName(screen.teacherProfile)}</strong> wilt verwijderen?
						Deze actie kan niet ongedaan worden gemaakt.
						<p className="mt-2 text-muted-foreground">
							Alle gegevens van deze docent worden permanent verwijderd, inclusief beschikbaarheid en
							lesovereenkomsten.
						</p>
					</>
				}
				onConfirm={page.confirmDelete}
			/>
		</div>
	);
}
