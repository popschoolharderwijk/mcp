import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { ConfirmStepPanel } from '@/components/agreements/ConfirmStepPanel';
import { PeriodStepContent } from '@/components/agreements/PeriodStepContent';
import { TeacherSlotStepContent } from '@/components/agreements/TeacherSlotStepContent';
import { UserStepContent } from '@/components/agreements/UserStepContent';
import type { AgreementWizardState, createWizardFormUpdaters } from '@/components/agreements/wizard/useAgreementWizard';
import { wizardSeatedStudentIds } from '@/components/agreements/wizard/wizardFormTypes';
import type { WizardStepPanelKind } from '@/components/agreements/wizardStepBodyHelpers';

type CurrentAgreementSlot = { day_of_week: number; start_time: string };

type WizardFormUpdaters = ReturnType<typeof createWizardFormUpdaters>;

interface WizardStepPanelProps {
	wizard: AgreementWizardState;
	updaters: WizardFormUpdaters;
	currentAgreementSlot: CurrentAgreementSlot | null;
}

function WizardUserStepPanel({ wizard, updaters }: WizardStepPanelProps) {
	return (
		<UserStepContent
			selectedStudentUserId={wizard.form.studentUserId}
			studentUserIds={wizard.form.studentUserIds}
			selectedLessonTypeId={wizard.form.lessonTypeId}
			selectedOfferingId={wizard.form.lessonFormId}
			scheduledClassId={wizard.form.scheduledClassId}
			lessonTypes={wizard.lessonTypes.map((lt) => ({
				id: lt.id,
				name: lt.name,
				icon: lt.icon,
				color: lt.color,
			}))}
			offerings={wizard.offerings}
			lessonTypeOptions={wizard.lessonTypeOptions}
			joinableClasses={wizard.joinableClasses}
			joinExistingClass={wizard.joinExistingClass}
			maxParticipants={wizard.maxParticipants}
			selectedOptionSnapshot={wizard.form.selectedOptionSnapshot}
			dateOfBirth={wizard.form.user?.date_of_birth}
			startDate={wizard.form.startDate}
			onStudentUserIdChange={updaters.onStudentUserIdChange}
			onUserChange={updaters.onUserChange}
			onStudentsChange={updaters.onStudentsChange}
			onLessonTypeChange={updaters.onLessonTypeChange}
			onOfferingChange={updaters.onOfferingChange}
			onOptionSnapshotChange={updaters.onOptionSnapshotChange}
			onJoinableClassChange={updaters.onJoinableClassChange}
		/>
	);
}

function WizardPeriodStepPanel({ wizard, updaters }: WizardStepPanelProps) {
	const { settings } = useAppSettingsContext();
	return (
		<PeriodStepContent
			startDate={wizard.form.startDate}
			endDate={wizard.form.endDate}
			onStartDateChange={updaters.onStartDateChange}
			onEndDateChange={updaters.onEndDateChange}
			startDatePickerRef={wizard.startDatePickerRef}
			minCommitmentMonths={settings.agreements.min_commitment_months}
		/>
	);
}

function WizardTeacherSlotStepPanel({ wizard, updaters, currentAgreementSlot }: WizardStepPanelProps) {
	const seatedIds = wizardSeatedStudentIds(wizard.form);
	return (
		<TeacherSlotStepContent
			teachers={wizard.teachers}
			selectedTeacher={wizard.selectedTeacher}
			excludeUserIds={seatedIds}
			includeUserIds={wizard.teachers.map((t) => t.userId)}
			slotsWithStatus={wizard.slotsWithStatus}
			selectedSlot={wizard.form.slot}
			currentAgreementSlot={currentAgreementSlot}
			loadingStep3={wizard.loadingSlots}
			isTeacherOwnStudent={wizard.isTeacherOwnStudent}
			onTeacherChange={updaters.onTeacherChange}
			onSlotClick={wizard.handleSlotClick}
			onReloadSlots={() => {
				void wizard.reloadSlots({ feedback: true });
			}}
			rooms={wizard.joinExistingClass ? undefined : wizard.rooms}
			maxParticipants={wizard.maxParticipants}
			roomId={wizard.form.roomId}
			onRoomIdChange={wizard.joinExistingClass ? undefined : updaters.onRoomIdChange}
		/>
	);
}

function wizardConfirmRoomName(wizard: AgreementWizardState): string | null | undefined {
	const selected = wizard.rooms.find((room) => room.id === wizard.form.roomId);
	if (selected) return selected.name;
	return wizard.effectiveSlot?.roomName;
}

function WizardConfirmStepPanel({ wizard }: WizardStepPanelProps) {
	return (
		<ConfirmStepPanel
			selectedUser={wizard.form.user}
			selectedStudents={wizard.form.students}
			selectedOfferingName={wizard.selectedOffering?.name}
			selectedLessonType={wizard.selectedLessonType}
			startDate={wizard.form.startDate}
			endDate={wizard.form.endDate}
			selectedTeacher={wizard.selectedTeacher}
			effectiveSlot={wizard.effectiveSlot}
			roomName={wizardConfirmRoomName(wizard)}
		/>
	);
}

export const WIZARD_STEP_PANELS: Record<WizardStepPanelKind, (props: WizardStepPanelProps) => JSX.Element> = {
	user: WizardUserStepPanel,
	period: WizardPeriodStepPanel,
	'teacher-slot': WizardTeacherSlotStepPanel,
	confirm: WizardConfirmStepPanel,
};
