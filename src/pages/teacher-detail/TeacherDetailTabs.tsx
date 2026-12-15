import { AgendaView } from '@/components/agenda/AgendaView';
import { ScopedAgreementsTable } from '@/components/agreements/ScopedAgreementsTable';
import { PersonDangerTabPanel } from '@/components/profile/PersonDangerTabPanel';
import { ProfileAddressSection } from '@/components/profile/ProfileAddressSection';
import { TeacherAvailabilitySection } from '@/components/teachers/TeacherAvailabilitySection';
import { TeacherDetailProfileTab } from '@/components/teachers/TeacherDetailProfileTab';
import { TeacherLessonTypesSection } from '@/components/teachers/TeacherLessonTypesSection';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { useAuth } from '@/hooks/useAuth';
import {
	buildPersonDetailTabItems,
	buildTeacherDetailTabItems,
	isPersonDetailTabId,
	type PersonDetailTabId,
	type PersonDetailTabsVariant,
	resolvePersonDetailTabsLayout,
	resolveShowPersonDangerTab,
} from '@/lib/profile/personDetailTabsHelpers';
import { profileAddressFieldsFromRow } from '@/lib/profile/profileAddressSectionHelpers';
import type { Teacher } from '@/types/teachers';

interface TeacherDetailTabsProps {
	targetTeacherUserId: string;
	teacherProfile: Teacher;
	lessonTypesCount: number;
	agreementsCount: number;
	availabilityCount: number;
	canAccess: boolean;
	includeAgenda: boolean;
	includeDanger?: boolean;
	activeTab: PersonDetailTabId;
	onTabChange: (tab: PersonDetailTabId) => void;
	onProfileUpdate: () => void;
	onLessonTypesMutated: () => void;
	onAvailabilityMutated: () => void;
	onDeleteClick?: () => void;
	/** Full page includes lesson types/agreements/availability; peek is profile/address/agenda only. */
	variant?: PersonDetailTabsVariant;
}

function TeacherDetailStaffExtraTabs({
	isPeek,
	targetTeacherUserId,
	canAccess,
	canMutateAgreements,
	onLessonTypesMutated,
	onAvailabilityMutated,
}: {
	isPeek: boolean;
	targetTeacherUserId: string;
	canAccess: boolean;
	canMutateAgreements: boolean;
	onLessonTypesMutated: () => void;
	onAvailabilityMutated: () => void;
}) {
	if (isPeek) return null;
	return (
		<>
			<PageTabsContent value="lesson-types" panelWidth="1/2">
				<TeacherLessonTypesSection
					teacherUserId={targetTeacherUserId}
					canEdit={canAccess}
					onMutated={onLessonTypesMutated}
				/>
			</PageTabsContent>

			<PageTabsContent value="agreements">
				<ScopedAgreementsTable teacherUserId={targetTeacherUserId} canMutate={canMutateAgreements} />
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

function resolveTeacherDetailItems(params: {
	isPeek: boolean;
	lessonTypesCount: number;
	agreementsCount: number;
	availabilityCount: number;
	includeAgenda: boolean;
	includeDanger: boolean;
}) {
	if (params.isPeek) return buildPersonDetailTabItems({ includeAgenda: true });
	return buildTeacherDetailTabItems(params.lessonTypesCount, params.agreementsCount, params.availabilityCount, {
		includeAgenda: params.includeAgenda,
		includeDanger: params.includeDanger,
	});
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
	lessonTypesCount,
	agreementsCount,
	availabilityCount,
	canAccess,
	includeAgenda,
	includeDanger = false,
	activeTab,
	onTabChange,
	onProfileUpdate,
	onLessonTypesMutated,
	onAvailabilityMutated,
	onDeleteClick,
	variant = 'full',
}: TeacherDetailTabsProps) {
	const { isPrivileged } = useAuth();
	const layout = resolvePersonDetailTabsLayout(variant);
	const showDanger = resolveShowPersonDangerTab(includeDanger, layout.isPeek, onDeleteClick);
	const items = resolveTeacherDetailItems({
		isPeek: layout.isPeek,
		lessonTypesCount,
		agreementsCount,
		availabilityCount,
		includeAgenda,
		includeDanger: showDanger,
	});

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

			<TeacherDetailStaffExtraTabs
				isPeek={layout.isPeek}
				targetTeacherUserId={targetTeacherUserId}
				canAccess={canAccess}
				canMutateAgreements={isPrivileged}
				onLessonTypesMutated={onLessonTypesMutated}
				onAvailabilityMutated={onAvailabilityMutated}
			/>

			<TeacherDetailAgendaTab
				targetTeacherUserId={targetTeacherUserId}
				canAccess={canAccess}
				includeAgenda={includeAgenda}
				isPeek={layout.isPeek}
				agendaPanelClassName={layout.agendaPanelClassName}
				agendaLayout={layout.agendaLayout}
			/>

			<PersonDangerTabPanel
				includeDanger={includeDanger}
				isPeek={layout.isPeek}
				onDeleteClick={onDeleteClick}
				panelWidth={layout.panelWidth}
				panelClassName={layout.formPanelClassName}
				description="Onomkeerbare acties voor deze docent"
				actionTitle="Docent verwijderen"
				actionDescription="Verwijder deze docent en alle bijbehorende gegevens permanent."
				actionLabel="Verwijder docent"
			/>
		</PageTabs>
	);
}
