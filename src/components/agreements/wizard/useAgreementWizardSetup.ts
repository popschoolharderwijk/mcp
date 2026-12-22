import { useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { STEP_ORDER, WizardStep } from '@/components/agreements/WizardStepIndicator';
import { useAgreementWizardNavigation } from '@/components/agreements/wizard/useAgreementWizardNavigation';
import { useAgreementWizardPrefill } from '@/components/agreements/wizard/useAgreementWizardPrefill';
import { useWizardDerivedState } from '@/components/agreements/wizard/useWizardDerivedState';
import { useWizardLessonTypes } from '@/components/agreements/wizard/wizardDataHooks';
import { wizardDefaultEndDateValue, wizardDefaultStartDate } from '@/components/agreements/wizard/wizardDateDefaults';
import { createInitialWizardForm, type WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import { useAutofocus } from '@/hooks/useAutofocus';

export interface AgreementWizardUrlParams {
	fromRequestId: string | null;
	returnTo: string | null;
	prefillStudentUserId: string | null;
	prefillLessonTypeId: string | null;
	prefillOfferingId: string | null;
	prefillOptionId: string | null;
	prefillScheduledClassId: string | null;
}

export function useAgreementWizardSetup(navigate: NavigateFunction, urlParams: AgreementWizardUrlParams) {
	const defaultStartDate = wizardDefaultStartDate();
	const defaultEndDate = wizardDefaultEndDateValue();

	const lessonTypes = useWizardLessonTypes();

	const [step, setStep] = useState<WizardStep>(WizardStep.User);
	const [form, setForm] = useState<WizardFormState>(() => createInitialWizardForm(defaultStartDate, defaultEndDate));
	const [highestStep, setHighestStep] = useState(0);
	const [partialConfirmOpen, setPartialConfirmOpen] = useState(false);
	const [saving, setSaving] = useState(false);
	const startDatePickerRef = useAutofocus<HTMLInputElement>(step === WizardStep.Period);

	const { teachers, offerings, lessonTypeOptions } = useAgreementWizardPrefill({
		urlParams,
		step,
		form,
		setForm,
	});

	const derived = useWizardDerivedState({ step, form, lessonTypes, offerings, teachers });
	const stepIndex = STEP_ORDER.indexOf(step);

	const { nextStep, prevStep, handleSave, handleSlotClick } = useAgreementWizardNavigation({
		step,
		highestStep,
		setStep,
		setHighestStep,
		form,
		joinExistingClass: derived.joinExistingClass,
		fromRequestId: urlParams.fromRequestId,
		returnTo: urlParams.returnTo,
		navigate,
		setSaving,
		setForm,
		setPartialConfirmOpen,
		rooms: derived.rooms,
		maxParticipants: derived.maxParticipants,
	});

	return {
		step,
		setStep,
		stepIndex,
		highestStep,
		form,
		setForm,
		lessonTypes,
		offerings,
		lessonTypeOptions,
		teachers,
		derived,
		partialConfirmOpen,
		setPartialConfirmOpen,
		saving,
		startDatePickerRef,
		nextStep,
		prevStep,
		handleSave,
		handleSlotClick,
	};
}
