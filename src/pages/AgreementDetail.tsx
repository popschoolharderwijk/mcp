import type { ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AgreementManagePanel } from '@/components/agreements/AgreementManagePanel';
import { AgreementOverviewPanel } from '@/components/agreements/AgreementOverviewPanel';
import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard';
import { ColorIcon } from '@/components/ui/color-icon';
import { resolveIconFromList } from '@/components/ui/icon-picker';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { UserPageHeader } from '@/components/ui/user-page-header';
import { MUSIC_ICONS } from '@/constants/icons';
import { useAgreementDetailPage } from '@/hooks/useAgreementDetailPage';
import { getDisplayName } from '@/lib/display-name';
import { wrapPageContentWidth } from '@/lib/layout/pageContentWidthHelpers';
import type { AgreementAgendaFocus } from '@/pages/agreementWizardLoaders';
import type { AgreementTableRow } from '@/types/lesson-agreements';

function agreementDetailHeaderTitle(agreement: AgreementTableRow): string {
	return `Overeenkomst ${getDisplayName(agreement.student)} (${agreement.lesson_type.name})`;
}

function agreementDetailAvatarBadge(lessonType: AgreementTableRow['lesson_type']): ReactNode {
	const icon = lessonType.icon ? resolveIconFromList(MUSIC_ICONS, lessonType.icon) : undefined;
	if (!icon && !lessonType.color) return null;
	return <ColorIcon icon={icon} color={lessonType.color} size="md" className="rounded-full ring-2 ring-background" />;
}

function AgreementDetailManageTabs({
	canManage,
	agreement,
	onDeleted,
}: {
	canManage: boolean;
	agreement: AgreementTableRow;
	onDeleted: () => void;
}) {
	if (!canManage) return null;
	return (
		<>
			<PageTabsContent value="stripe">
				<SubscriptionCard lessonAgreementId={agreement.id} studentUserId={agreement.student_user_id} />
			</PageTabsContent>
			<PageTabsContent value="manage">
				<AgreementManagePanel agreement={agreement} onDeleted={onDeleted} />
			</PageTabsContent>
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
				avatarBadge={agreementDetailAvatarBadge(agreement.lesson_type)}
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
						isPrivileged={page.canEditAgreement}
						onAgreementUpdated={page.reloadAgreement}
					/>
				</PageTabsContent>

				<AgreementDetailManageTabs canManage={page.canManage} agreement={agreement} onDeleted={onDeleted} />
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
