import { useEffect, useMemo, useState } from 'react';
import { PartialSlotConfirmDialog } from '@/components/agreements/PartialSlotConfirmDialog';
import { TeacherSlotStepContent } from '@/components/agreements/TeacherSlotStepContent';
import { WizardStep } from '@/components/agreements/WizardStepIndicator';
import { getCurrentAgreementSlot } from '@/components/agreements/wizard/useAgreementWizard';
import { useWizardTeacherSlots, useWizardTeachers } from '@/components/agreements/wizard/wizardDataHooks';
import { wizardDefaultEndDate } from '@/components/agreements/wizard/wizardDateDefaults';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormDialogFooter } from '@/components/ui/form-dialog-footer';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import {
	buildAgreementSlotSelection,
	canSaveAgreementTeacherSlot,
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
	const currentAgreementSlot = getCurrentAgreementSlot(true, agreement, teacherUserId);

	const canSave = canSaveAgreementTeacherSlot({
		teacherUserId,
		slot,
		isTeacherOwnStudent,
	});

	const handleSave = async () => {
		if (!teacherUserId || !slot || !canSave) return;
		setSaving(true);
		const ok = await updateAgreementTeacherSlot(agreement.id, { teacherUserId, slot });
		setSaving(false);
		if (!ok) return;
		onOpenChange(false);
		onSaved();
	};

	return (
		<>
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent className="max-w-lg">
					<DialogHeader>
						<DialogTitle>Bewerken</DialogTitle>
					</DialogHeader>
					<TeacherSlotStepContent
						teachers={teachers}
						selectedTeacher={selectedTeacher}
						excludeUserIds={[agreement.student_user_id]}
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
					<FormDialogFooter
						isEditing
						saving={saving}
						disabled={!canSave}
						onCancel={() => onOpenChange(false)}
						onSave={() => {
							void handleSave();
						}}
					/>
				</DialogContent>
			</Dialog>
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
