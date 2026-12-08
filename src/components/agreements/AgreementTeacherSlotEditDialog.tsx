import { useEffect, useMemo, useState } from 'react';
import {
	AgreementDetailEditDialogShell,
	runAgreementDetailEditSave,
} from '@/components/agreements/AgreementDetailEditDialogShell';
import { PartialSlotConfirmDialog } from '@/components/agreements/PartialSlotConfirmDialog';
import { TeacherSlotStepContent } from '@/components/agreements/TeacherSlotStepContent';
import { WizardStep } from '@/components/agreements/WizardStepIndicator';
import { useWizardTeacherSlots, useWizardTeachers } from '@/components/agreements/wizard/wizardDataHooks';
import { wizardDefaultEndDate } from '@/components/agreements/wizard/wizardDateDefaults';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import {
	buildAgreementSlotSelection,
	canSaveAgreementTeacherSlot,
	getCurrentAgreementSlotForTeacher,
	syncAgreementSlotWithLoadedSlots,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { updateAgreementTeacherSlot } from '@/lib/agreements/agreementDetailEditSave';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementTeacherSlotEditDialogProps {
	open: boolean;
	agreement: AgreementTableRow;
	roomName: string | null;
	onOpenChange: (open: boolean) => void;
	onSaved: () => void;
}

export function AgreementTeacherSlotEditDialog({
	open,
	agreement,
	roomName,
	onOpenChange,
	onSaved,
}: AgreementTeacherSlotEditDialogProps) {
	const step = open ? WizardStep.TeacherSlot : WizardStep.User;
	const endDate = agreement.end_date?.trim() ? agreement.end_date : wizardDefaultEndDate();
	const selectedLessonType = useMemo(
		() => ({
			duration_minutes: agreement.duration_minutes,
			frequency: agreement.frequency,
		}),
		[agreement.duration_minutes, agreement.frequency],
	);

	const [teacherUserId, setTeacherUserId] = useState<string | null>(agreement.teacher_user_id);
	const [slot, setSlot] = useState<SlotWithStatus | null>(() => buildAgreementSlotSelection(agreement, roomName));
	const [partialConfirmOpen, setPartialConfirmOpen] = useState(false);
	const [saving, setSaving] = useState(false);

	const teachers = useWizardTeachers(step, agreement.lesson_type_id);
	const { slots, loading, reloadSlots } = useWizardTeacherSlots(
		step,
		teacherUserId,
		agreement.lesson_type_id,
		agreement.start_date,
		endDate,
		agreement,
		selectedLessonType,
	);

	useEffect(() => {
		if (!open) return;
		setTeacherUserId(agreement.teacher_user_id);
		setSlot(buildAgreementSlotSelection(agreement, roomName));
		setPartialConfirmOpen(false);
	}, [open, agreement, roomName]);

	useEffect(() => {
		if (!open) return;
		setSlot((current) => syncAgreementSlotWithLoadedSlots(slots, current));
	}, [open, slots]);

	const selectedTeacher = useMemo(
		() => teachers.find((teacher) => teacher.userId === teacherUserId),
		[teachers, teacherUserId],
	);
	const isTeacherOwnStudent = Boolean(teacherUserId && teacherUserId === agreement.student_user_id);
	const currentAgreementSlot = getCurrentAgreementSlotForTeacher(agreement, teacherUserId);

	const canSave = canSaveAgreementTeacherSlot({
		teacherUserId,
		slot,
		isTeacherOwnStudent,
		agreement,
	});

	return (
		<>
			<AgreementDetailEditDialogShell
				open={open}
				onOpenChange={onOpenChange}
				saving={saving}
				canSave={canSave}
				contentClassName="max-w-lg"
				onSave={() => {
					if (!teacherUserId || !slot) return;
					void runAgreementDetailEditSave({
						canSave,
						setSaving,
						save: () => updateAgreementTeacherSlot(agreement.id, { teacherUserId, slot }),
						onOpenChange,
						onSaved,
					});
				}}
			>
				<TeacherSlotStepContent
					teachers={teachers}
					selectedTeacher={selectedTeacher}
					excludeUserIds={[agreement.student_user_id]}
					includeUserIds={teachers.map((teacher) => teacher.userId)}
					slotsWithStatus={slots}
					selectedSlot={slot}
					currentAgreementSlot={currentAgreementSlot}
					loadingStep3={loading}
					isTeacherOwnStudent={isTeacherOwnStudent}
					onTeacherChange={(userId) => {
						setTeacherUserId(userId);
						setSlot(null);
					}}
					onSlotClick={(nextSlot) => {
						if (nextSlot.status === 'occupied') return;
						setSlot(nextSlot);
						if (nextSlot.status === 'partial') {
							setPartialConfirmOpen(true);
						}
					}}
					onReloadSlots={() => {
						void reloadSlots({ feedback: true });
					}}
				/>
			</AgreementDetailEditDialogShell>
			<PartialSlotConfirmDialog
				open={partialConfirmOpen}
				slot={slot}
				onCancel={() => {
					setPartialConfirmOpen(false);
					setSlot(null);
				}}
				onConfirm={() => setPartialConfirmOpen(false)}
			/>
		</>
	);
}
