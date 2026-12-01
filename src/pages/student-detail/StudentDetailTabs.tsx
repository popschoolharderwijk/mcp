import { AgendaView } from '@/components/agenda/AgendaView';
import { ScopedAgreementsTable } from '@/components/agreements/ScopedAgreementsTable';
import { PersonDangerTabPanel } from '@/components/profile/PersonDangerTabPanel';
import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { SignupRequestItem } from '@/components/students/SignupRequestItem';
import { StudentAddressSection } from '@/components/students/StudentAddressSection';
import { StudentParentSection } from '@/components/students/StudentParentSection';
import { StudentSignupRequestsCard } from '@/components/students/StudentProfileCards';
import { StudentProfileSection } from '@/components/students/StudentProfileSection';
import { useStudentProfileForm } from '@/components/students/useStudentProfileForm';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import {
	appendPersonDangerTabItem,
	buildAgreementsTabLabel,
	type PersonDetailTabsVariant,
	resolvePersonDetailTabsLayout,
	resolveShowPersonDangerTab,
} from '@/lib/profile/personDetailTabsHelpers';
import { isStudentDetailTabId, type StudentDetailTabId } from '@/lib/students/studentDetailTabsHelpers';
import type { LessonAgreementWithTeacher } from '@/types/lesson-agreements';
import type { Student } from '@/types/students';

interface StudentDetailTabsProps {
	userId: string;
	student: Student;
	agreements: LessonAgreementWithTeacher[];
	signupRequests: SignupRequestDetail[];
	isPrivileged: boolean;
	canViewPersonalData: boolean;
	canManagePersonalData: boolean;
	canEditAgenda: boolean;
	includeAgenda: boolean;
	includeDanger?: boolean;
	activeTab: StudentDetailTabId;
	onTabChange: (tab: StudentDetailTabId) => void;
	onProfileUpdate: () => void;
	onDeleteClick?: () => void;
	/** Full page includes agreements/signups; peek is profile/address/parent/agenda only. */
	variant?: PersonDetailTabsVariant;
}

function buildStudentPersonalTabItems(): { value: StudentDetailTabId; label: string }[] {
	return [
		{ value: 'profile', label: 'Profiel' },
		{ value: 'address', label: 'Adres' },
		{ value: 'parent', label: 'Ouder/voogd' },
	];
}

function buildStudentFullTabItems(params: {
	canViewPersonalData: boolean;
	agreementsCount: number;
	signupRequestsCount: number;
	includeAgenda: boolean;
	includeDanger: boolean;
}) {
	return appendPersonDangerTabItem(
		[
			...(params.canViewPersonalData ? buildStudentPersonalTabItems() : []),
			{ value: 'agreements' as const, label: buildAgreementsTabLabel(params.agreementsCount) },
			{ value: 'signups' as const, label: `Aanmeldingen (${params.signupRequestsCount})` },
			...(params.includeAgenda ? [{ value: 'agenda' as const, label: 'Agenda' }] : []),
		],
		params.includeDanger,
	);
}

function buildStudentTabItems(params: {
	isPeek: boolean;
	canViewPersonalData: boolean;
	agreementsCount: number;
	signupRequestsCount: number;
	includeAgenda: boolean;
	includeDanger: boolean;
}) {
	if (params.isPeek) {
		return [...buildStudentPersonalTabItems(), { value: 'agenda' as const, label: 'Agenda' }];
	}
	return buildStudentFullTabItems(params);
}

function StudentPersonalFormTabs({
	show,
	student,
	canEdit,
	onProfileUpdate,
	panelWidth,
	panelClassName,
}: {
	show: boolean;
	student: Student;
	canEdit: boolean;
	onProfileUpdate: () => void;
	panelWidth: 'full' | '1/2';
	panelClassName?: string;
}) {
	const { vm, saving, runSave, setDateOfBirthDraftSynced, hasScopeChanges } = useStudentProfileForm(
		student,
		onProfileUpdate,
	);

	if (!show) return null;

	return (
		<>
			<PageTabsContent value="profile" panelWidth={panelWidth} className={panelClassName}>
				<StudentProfileSection
					student={student}
					vm={vm}
					canEdit={canEdit}
					saving={saving}
					onSave={() => void runSave('profile')}
					onProfileUpdate={onProfileUpdate}
					saveDisabled={!hasScopeChanges('profile')}
					onDateOfBirthDraftSyncedChange={setDateOfBirthDraftSynced}
				/>
			</PageTabsContent>
			<PageTabsContent value="address" panelWidth={panelWidth} className={panelClassName}>
				<StudentAddressSection
					vm={vm}
					canEdit={canEdit}
					saving={saving}
					onSave={() => void runSave('address')}
					saveDisabled={!hasScopeChanges('address')}
				/>
			</PageTabsContent>
			<PageTabsContent value="parent" panelWidth={panelWidth} className={panelClassName}>
				<StudentParentSection
					vm={vm}
					canEdit={canEdit}
					saving={saving}
					onSave={() => void runSave('parent')}
					saveDisabled={!hasScopeChanges('parent')}
				/>
			</PageTabsContent>
		</>
	);
}

function StudentDetailSharedTabs({
	userId,
	signupRequests,
	canEditAgenda,
	canMutateAgreements,
	includeAgenda,
	onAgreementsMutated,
	agendaPanelClassName,
	agendaLayout,
}: {
	userId: string;
	signupRequests: SignupRequestDetail[];
	canEditAgenda: boolean;
	canMutateAgreements: boolean;
	includeAgenda: boolean;
	onAgreementsMutated: () => void;
	agendaPanelClassName: string | undefined;
	agendaLayout: 'page' | 'embedded';
}) {
	return (
		<>
			<PageTabsContent value="agreements">
				<ScopedAgreementsTable
					studentUserId={userId}
					canMutate={canMutateAgreements}
					onAgreementsMutated={onAgreementsMutated}
				/>
			</PageTabsContent>

			<PageTabsContent value="signups" panelWidth="1/2">
				<StudentSignupRequestsCard
					requests={signupRequests}
					description="Aanmeldingen gekoppeld aan dit e-mailadres"
					emptyMessage="Geen aanmeldingen"
					renderItem={(request) => <SignupRequestItem key={request.id} request={request} />}
				/>
			</PageTabsContent>

			{includeAgenda ? (
				<PageTabsContent value="agenda" className={agendaPanelClassName}>
					<AgendaView userId={userId} canEdit={canEditAgenda} layout={agendaLayout} />
				</PageTabsContent>
			) : null}
		</>
	);
}

function StudentDetailExtraTabs({
	isPeek,
	userId,
	signupRequests,
	canEditAgenda,
	canMutateAgreements,
	includeAgenda,
	onAgreementsMutated,
	agendaPanelClassName,
	agendaLayout,
}: {
	isPeek: boolean;
	userId: string;
	signupRequests: SignupRequestDetail[];
	canEditAgenda: boolean;
	canMutateAgreements: boolean;
	includeAgenda: boolean;
	onAgreementsMutated: () => void;
	agendaPanelClassName: string | undefined;
	agendaLayout: 'page' | 'embedded';
}) {
	if (isPeek) {
		return (
			<PageTabsContent value="agenda" className={agendaPanelClassName}>
				<AgendaView userId={userId} canEdit={canEditAgenda} layout={agendaLayout} />
			</PageTabsContent>
		);
	}
	return (
		<StudentDetailSharedTabs
			userId={userId}
			signupRequests={signupRequests}
			canEditAgenda={canEditAgenda}
			canMutateAgreements={canMutateAgreements}
			includeAgenda={includeAgenda}
			onAgreementsMutated={onAgreementsMutated}
			agendaPanelClassName={agendaPanelClassName}
			agendaLayout={agendaLayout}
		/>
	);
}

export function StudentDetailTabs({
	userId,
	student,
	agreements,
	signupRequests,
	isPrivileged,
	canViewPersonalData,
	canManagePersonalData,
	canEditAgenda,
	includeAgenda,
	includeDanger = false,
	activeTab,
	onTabChange,
	onProfileUpdate,
	onDeleteClick,
	variant = 'full',
}: StudentDetailTabsProps) {
	const layout = resolvePersonDetailTabsLayout(variant);
	const showPersonal = layout.isPeek || canViewPersonalData;
	const showDanger = resolveShowPersonDangerTab(includeDanger, layout.isPeek, onDeleteClick);
	const items = buildStudentTabItems({
		isPeek: layout.isPeek,
		canViewPersonalData,
		agreementsCount: agreements.length,
		signupRequestsCount: signupRequests.length,
		includeAgenda,
		includeDanger: showDanger,
	});

	return (
		<PageTabs
			value={activeTab}
			onValueChange={onTabChange}
			isTabId={isStudentDetailTabId}
			items={items}
			className={layout.tabsClassName}
			keepAlive
		>
			<StudentPersonalFormTabs
				show={showPersonal}
				student={student}
				canEdit={canManagePersonalData}
				onProfileUpdate={onProfileUpdate}
				panelWidth={layout.panelWidth}
				panelClassName={layout.formPanelClassName}
			/>

			<StudentDetailExtraTabs
				isPeek={layout.isPeek}
				userId={userId}
				signupRequests={signupRequests}
				canEditAgenda={canEditAgenda}
				canMutateAgreements={isPrivileged}
				includeAgenda={includeAgenda}
				onAgreementsMutated={onProfileUpdate}
				agendaPanelClassName={layout.agendaPanelClassName}
				agendaLayout={layout.agendaLayout}
			/>

			<PersonDangerTabPanel
				includeDanger={includeDanger}
				isPeek={layout.isPeek}
				onDeleteClick={onDeleteClick}
				panelWidth={layout.panelWidth}
				panelClassName={layout.formPanelClassName}
				description="Onomkeerbare acties voor deze leerling"
				actionTitle="Leerling verwijderen"
				actionDescription="Verwijder deze leerling en alle bijbehorende gegevens permanent."
				actionLabel="Verwijder leerling"
			/>
		</PageTabs>
	);
}
