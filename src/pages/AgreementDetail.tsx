import { Link, Navigate } from 'react-router-dom';
import { AgreementOverviewPanel } from '@/components/agreements/AgreementOverviewPanel';
import { SubscriptionCard } from '@/components/subscriptions/SubscriptionCard';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { useAgreementDetailPage } from '@/hooks/useAgreementDetailPage';
import { wrapPageContentWidth } from '@/lib/layout/pageContentWidthHelpers';
import { buildStudentDetailPath } from '@/lib/students/studentDetailTabsHelpers';
import type { AgreementTableRow } from '@/types/lesson-agreements';

function agreementDetailStudentName(agreement: AgreementTableRow): string {
	return (
		[agreement.student.first_name, agreement.student.last_name].filter(Boolean).join(' ') || agreement.student.email
	);
}

export default function AgreementDetail() {
	const page = useAgreementDetailPage();

	if (page.pageGate.kind === 'loading') {
		return <PageSkeleton variant="header-and-tabs" />;
	}

	if (page.pageGate.kind === 'redirect') {
		return <Navigate to={page.pageGate.to} replace />;
	}

	const { agreement, roomName, agendaFocus } = page.pageGate;
	const studentName = agreementDetailStudentName(agreement);

	return wrapPageContentWidth(
		'1/2',
		<div className="space-y-6">
			<PageHeader
				title={
					<Link to={buildStudentDetailPath(agreement.student_user_id)} className="hover:underline">
						{studentName}
					</Link>
				}
				subtitle={agreement.lesson_type.name}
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

				{page.canViewStripe ? (
					<PageTabsContent value="stripe">
						<SubscriptionCard lessonAgreementId={agreement.id} studentUserId={agreement.student_user_id} />
					</PageTabsContent>
				) : null}
			</PageTabs>
		</div>,
	);
}
