import { AgendaView } from '@/components/agenda/AgendaView';
import { ScopedAgreementsTable } from '@/components/agreements/ScopedAgreementsTable';
import { ProfileAddressSection } from '@/components/profile/ProfileAddressSection';
import { TeacherAvailabilitySection } from '@/components/teachers/TeacherAvailabilitySection';
import { TeacherDetailProfileTab } from '@/components/teachers/TeacherDetailProfileTab';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { useAuth } from '@/hooks/useAuth';
import {
	buildPersonDetailTabItems,
	buildTeacherDetailTabItems,
	isPersonDetailTabId,
	type PersonDetailTabId,
	type PersonDetailTabsVariant,
	resolvePersonDetailTabsLayout,
} from '@/lib/profile/personDetailTabsHelpers';
import { profileAddressFieldsFromRow } from '@/lib/profile/profileAddressSectionHelpers';
import type { Teacher } from '@/types/teachers';

export interface TeacherDetailTabsProps {
	targetTeacherUserId: string;
	teacherProfile: Teacher;
	agreementsCount: number;
	availabilityCount: number;
	canAccess: boolean;
	includeAgenda: boolean;
	activeTab: PersonDetailTabId;
	onTabChange: (tab: PersonDetailTabId) => void;
	onProfileUpdate: () => void;
	onAvailabilityMutated: () => void;
	/** Full page includes agreements/availability; peek is profile/address/agenda only. */
	variant?: PersonDetailTabsVariant;
}

function TeacherDetailStaffExtraTabs({
	targetTeacherUserId,
	canAccess,
	canMutateAgreements,
	onProfileUpdate,
	onAvailabilityMutated,
}: {
	targetTeacherUserId: string;
	canAccess: boolean;
	canMutateAgreements: boolean;
	onProfileUpdate: () => void;
	onAvailabilityMutated: () => void;
}) {
	return (
		<>
			<PageTabsContent value="agreements">
				<ScopedAgreementsTable
					teacherUserId={targetTeacherUserId}
					canMutate={canMutateAgreements}
					onAgreementsMutated={onProfileUpdate}
				/>
			</PageTabsContent>

			<PageTabsContent value="availability" panelWidth="1/2">
				<TeacherAvailabilitySection
					teacherUserId={targetTeacherUserId}
					canEdit={canAccess}
					onBlocksMutated={onAvailabilityMutated}
				/>
			</PageTabsContent>
		</>
	);
}

function TeacherDetailAgendaTab({
	targetTeacherUserId,
	canAccess,
	includeAgenda,
	isPeek,
	agendaPanelClassName,
	agendaLayout,
}: {
	targetTeacherUserId: string;
	canAccess: boolean;
	includeAgenda: boolean;
	isPeek: boolean;
	agendaPanelClassName: string | undefined;
	agendaLayout: 'embedded' | 'page';
}) {
	if (!includeAgenda && !isPeek) return null;
	return (
		<PageTabsContent value="agenda" className={agendaPanelClassName}>
			<AgendaView userId={targetTeacherUserId} canEdit={canAccess} layout={agendaLayout} />
		</PageTabsContent>
	);
}

export function TeacherDetailTabs({
	targetTeacherUserId,
	teacherProfile,
	agreementsCount,
	availabilityCount,
	canAccess,
	includeAgenda,
	activeTab,
	onTabChange,
	onProfileUpdate,
	onAvailabilityMutated,
	variant = 'full',
}: TeacherDetailTabsProps) {
	const { isPrivileged } = useAuth();
	const layout = resolvePersonDetailTabsLayout(variant);
	const items = layout.isPeek
		? buildPersonDetailTabItems({ includeAgenda: true })
		: buildTeacherDetailTabItems(agreementsCount, availabilityCount, { includeAgenda });

	return (
		<PageTabs
			value={activeTab}
			onValueChange={onTabChange}
			isTabId={isPersonDetailTabId}
			items={items}
			className={layout.tabsClassName}
			keepAlive
		>
			<PageTabsContent value="profile" panelWidth={layout.panelWidth} className={layout.formPanelClassName}>
				<TeacherDetailProfileTab
					targetTeacherUserId={targetTeacherUserId}
					teacherProfile={teacherProfile}
					canAccess={canAccess}
					onProfileUpdate={onProfileUpdate}
					includeExtras={!layout.isPeek}
				/>
			</PageTabsContent>

			<PageTabsContent value="address" panelWidth={layout.panelWidth} className={layout.formPanelClassName}>
				<ProfileAddressSection
					userId={teacherProfile.user_id}
					canEdit={canAccess}
					initialAddress={profileAddressFieldsFromRow(teacherProfile)}
					onUpdate={onProfileUpdate}
					idPrefix="teacher-address"
				/>
			</PageTabsContent>

			{layout.isPeek ? null : (
				<TeacherDetailStaffExtraTabs
					targetTeacherUserId={targetTeacherUserId}
					canAccess={canAccess}
					canMutateAgreements={isPrivileged}
					onProfileUpdate={onProfileUpdate}
					onAvailabilityMutated={onAvailabilityMutated}
				/>
			)}

			<TeacherDetailAgendaTab
				targetTeacherUserId={targetTeacherUserId}
				canAccess={canAccess}
				includeAgenda={includeAgenda}
				isPeek={layout.isPeek}
				agendaPanelClassName={layout.agendaPanelClassName}
				agendaLayout={layout.agendaLayout}
			/>
		</PageTabs>
	);
}
