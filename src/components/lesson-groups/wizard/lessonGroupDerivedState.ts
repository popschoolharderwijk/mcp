import { LGStep } from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import type { EmptyClassPolicy } from '@/types/lesson-agreements';

interface StepProceedInput {
	step: LGStep;
	lessonTypeId: string | null;
	lessonFormId: string | null;
	lessonFormOptionId: string | null;
	durationMinutes: number;
	startDate: string;
	endDate: string;
	teacherUserId: string | null;
	slot: SlotWithStatus | null;
	memberIds: string[];
	maxParticipants: number;
	emptyClassPolicy: EmptyClassPolicy | null;
	isEditMode: boolean;
}

export function canProceedFromLessonGroupStep(input: StepProceedInput): boolean {
	if (input.step === LGStep.Basics) {
		const endOk = !input.endDate || new Date(input.endDate) >= new Date(input.startDate);
		return Boolean(
			input.lessonTypeId &&
				input.lessonFormId &&
				input.lessonFormOptionId &&
				input.durationMinutes > 0 &&
				input.startDate &&
				endOk,
		);
	}
	if (input.step === LGStep.Teacher) {
		return Boolean(input.teacherUserId && input.slot && input.slot.status !== 'occupied');
	}
	if (input.step === LGStep.Members) {
		if (input.memberIds.length > input.maxParticipants) return false;
		if (!input.isEditMode && input.emptyClassPolicy === 'close' && input.memberIds.length === 0) return false;
		return true;
	}
	return true;
}

export function teacherStepCanProceed(teacherUserId: string | null, slot: SlotWithStatus | null): boolean {
	return Boolean(teacherUserId && slot && slot.status !== 'occupied');
}
