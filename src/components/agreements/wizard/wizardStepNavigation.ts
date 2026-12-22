import type { Dispatch, SetStateAction } from 'react';
import { STEP_ORDER, WizardStep } from '@/components/agreements/WizardStepIndicator';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import { defaultRoomIdFromSlotName } from '@/lib/classes/classRoomHelpers';
import { reportDatePickerInputValidity } from '@/lib/date/datePickerHelpers';

function getWizardNextStepIndex(step: WizardStep, joinExistingClass: boolean): number {
	const next = STEP_ORDER.indexOf(step) + 1;
	if (joinExistingClass && STEP_ORDER[next] === WizardStep.TeacherSlot) {
		return next + 1;
	}
	return next;
}

function getWizardPreviousStep(step: WizardStep, joinExistingClass: boolean): WizardStep | null {
	const stepIndex = STEP_ORDER.indexOf(step);
	if (stepIndex === 0) return null;
	const previous = STEP_ORDER[stepIndex - 1];
	if (joinExistingClass && previous === WizardStep.TeacherSlot) {
		return STEP_ORDER[stepIndex - 2] ?? null;
	}
	return previous;
}

function canLeaveWizardPeriodStep(): boolean {
	if (!reportDatePickerInputValidity('wizard-start')) return false;
	return reportDatePickerInputValidity('wizard-end');
}

export function createWizardNextStepHandler(
	step: WizardStep,
	highestStep: number,
	setStep: (step: WizardStep) => void,
	setHighestStep: (step: number) => void,
	joinExistingClass = false,
) {
	const stepIndex = STEP_ORDER.indexOf(step);
	const isLastStep = stepIndex === STEP_ORDER.length - 1;
	return () => {
		if (isLastStep) return;
		if (step === WizardStep.Period && !canLeaveWizardPeriodStep()) return;
		const next = getWizardNextStepIndex(step, joinExistingClass);
		setStep(STEP_ORDER[next]);
		if (next > highestStep) setHighestStep(next);
	};
}

export function createWizardPrevStepHandler(
	step: WizardStep,
	setStep: (step: WizardStep) => void,
	joinExistingClass = false,
) {
	return () => {
		const previous = getWizardPreviousStep(step, joinExistingClass);
		if (previous) setStep(previous);
	};
}

export function createWizardSlotClickHandler(
	setForm: Dispatch<SetStateAction<WizardFormState>>,
	setPartialConfirmOpen: (open: boolean) => void,
	rooms: readonly { id: string; name: string; max_capacity: number; is_active: boolean }[] = [],
	maxParticipants = 1,
) {
	return (slot: SlotWithStatus) => {
		if (slot.status === 'occupied') return;
		setForm((f) => ({
			...f,
			slot,
			roomId: defaultRoomIdFromSlotName(rooms, slot.roomName, maxParticipants),
		}));
		if (slot.status === 'partial') {
			setPartialConfirmOpen(true);
		}
	};
}
