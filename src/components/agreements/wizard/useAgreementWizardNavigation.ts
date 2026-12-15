import { type Dispatch, type SetStateAction, useMemo } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import type { WizardStep } from '@/components/agreements/WizardStepIndicator';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import {
	createWizardNextStepHandler,
	createWizardPrevStepHandler,
	createWizardSlotClickHandler,
} from '@/components/agreements/wizard/wizardStepNavigation';
import { runWizardLoad } from '@/pages/agreementWizardLoaders';

function createWizardSaveHandler(
	form: WizardFormState,
	isDuoLesson: boolean,
	fromRequestId: string | null,
	returnTo: string | null,
	navigate: NavigateFunction,
	setSaving: (saving: boolean) => void,
) {
	return () => {
		setSaving(true);
		void runWizardLoad('save', {
			form,
			isDuoLesson,
			fromRequestId,
			returnTo,
			navigate,
		}).finally(() => setSaving(false));
	};
}

interface UseAgreementWizardNavigationParams {
	step: WizardStep;
	highestStep: number;
	setStep: (step: WizardStep) => void;
	setHighestStep: (step: number) => void;
	form: WizardFormState;
	isDuoLesson: boolean;
	fromRequestId: string | null;
	returnTo: string | null;
	navigate: NavigateFunction;
	setSaving: (saving: boolean) => void;
	setForm: Dispatch<SetStateAction<WizardFormState>>;
	setPartialConfirmOpen: (open: boolean) => void;
}

export function useAgreementWizardNavigation(params: UseAgreementWizardNavigationParams) {
	const nextStep = useMemo(
		() => createWizardNextStepHandler(params.step, params.highestStep, params.setStep, params.setHighestStep),
		[params.step, params.highestStep, params.setStep, params.setHighestStep],
	);
	const prevStep = useMemo(
		() => createWizardPrevStepHandler(params.step, params.setStep),
		[params.step, params.setStep],
	);
	const handleSave = useMemo(
		() =>
			createWizardSaveHandler(
				params.form,
				params.isDuoLesson,
				params.fromRequestId,
				params.returnTo,
				params.navigate,
				params.setSaving,
			),
		[params.form, params.isDuoLesson, params.fromRequestId, params.returnTo, params.navigate, params.setSaving],
	);
	const handleSlotClick = useMemo(
		() => createWizardSlotClickHandler(params.setForm, params.setPartialConfirmOpen),
		[params.setForm, params.setPartialConfirmOpen],
	);

	return { nextStep, prevStep, handleSave, handleSlotClick };
}
