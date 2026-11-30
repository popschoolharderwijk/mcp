import { Navigate } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { UserPageHeader } from '@/components/ui/user-page-header';
import { useTeacherDetailPage } from '@/hooks/useTeacherDetailPage';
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
				agreementsCount={page.agreementsCount}
				availabilityCount={page.availabilityCount}
				canAccess={page.canAccess}
				includeAgenda={page.includeAgenda}
				activeTab={page.activeTab}
				onTabChange={page.onTabChange}
				onProfileUpdate={page.onProfileUpdate}
				onAvailabilityMutated={page.onAvailabilityMutated}
			/>
		</div>
	);
}
