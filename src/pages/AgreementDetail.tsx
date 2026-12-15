import { Navigate, useNavigate } from 'react-router-dom';
import { AgreementDetailAvatarBadge, agreementDetailHeaderTitle } from '@/components/agreements/AgreementDetailHeader';
import { AgreementManagePanel } from '@/components/agreements/AgreementManagePanel';
import { AgreementOverviewPanel } from '@/components/agreements/AgreementOverviewPanel';
import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { UserPageHeader } from '@/components/ui/user-page-header';
import { useAgreementDetailPage } from '@/hooks/useAgreementDetailPage';
import type { AgreementDetailAccess } from '@/lib/agreements/agreementDetailTabsHelpers';
import { wrapPageContentWidth } from '@/lib/layout/pageContentWidthHelpers';
import type { AgreementAgendaFocus } from '@/pages/agreementWizardLoaders';
import type { AgreementTableRow } from '@/types/lesson-agreements';

function AgreementDetailExtraTabs({
	access,
	agreement,
	onDeleted,
	onCancelled,
}: {
	access: AgreementDetailAccess;
	agreement: AgreementTableRow;
	onDeleted: () => void;
	onCancelled: () => void;
}) {
	return (
		<>
			{access.canViewStripe ? (
				<PageTabsContent value="stripe">
					<SubscriptionCard
						lessonAgreementId={agreement.id}
						studentUserId={agreement.student_user_id}
						allowStaffActions={access.allowStaffStripeActions}
					/>
				</PageTabsContent>
			) : null}
			{access.canShowManageTab ? (
				<PageTabsContent value="manage">
					<AgreementManagePanel
						agreement={agreement}
						canCancel={access.canCancel}
						canDelete={access.canDelete}
						onDeleted={onDeleted}
						onCancelled={onCancelled}
					/>
				</PageTabsContent>
			) : null}
		</>
	);
}

function AgreementDetailReady({
	agreement,
	roomName,
	agendaFocus,
	page,
	onDeleted,
}: {
	agreement: AgreementTableRow;
	roomName: string | null;
	agendaFocus: AgreementAgendaFocus | null;
	page: ReturnType<typeof useAgreementDetailPage>;
	onDeleted: () => void;
}) {
	return wrapPageContentWidth(
		'1/2',
		<div className="space-y-6">
			<UserPageHeader
				profile={agreement.student}
				title={agreementDetailHeaderTitle(agreement)}
				avatarBadge={<AgreementDetailAvatarBadge lessonType={agreement.lesson_type} />}
			/>

			<PageTabs
				value={page.activeTab}
				onValueChange={page.onTabChange}
				isTabId={page.isTabId}
				items={page.tabItems}
			>
				<PageTabsContent value="overview">
					<AgreementOverviewPanel
						agreement={agreement}
						roomName={roomName}
						agendaFocus={agendaFocus}
						agendaFocusUserId={page.agendaFocusUserId}
						isPrivileged={page.access.canEditAgreement}
						teacherInteractive={page.access.teacherInteractive}
						onAgreementUpdated={page.reloadAgreement}
					/>
				</PageTabsContent>

				<AgreementDetailExtraTabs
					access={page.access}
					agreement={agreement}
					onDeleted={onDeleted}
					onCancelled={page.reloadAgreement}
				/>
			</PageTabs>
		</div>,
	);
}

export default function AgreementDetail() {
	const page = useAgreementDetailPage();
	const navigate = useNavigate();

	if (page.pageGate.kind === 'loading') {
		return <PageSkeleton variant="header-and-tabs" />;
	}

	if (page.pageGate.kind === 'redirect') {
		return <Navigate to={page.pageGate.to} replace />;
	}

	const { agreement, roomName, agendaFocus } = page.pageGate;
	return (
		<AgreementDetailReady
			agreement={agreement}
			roomName={roomName}
			agendaFocus={agendaFocus}
			page={page}
			onDeleted={() => navigate('/agreements')}
		/>
	);
}
