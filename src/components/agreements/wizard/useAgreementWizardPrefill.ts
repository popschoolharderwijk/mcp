import type { Dispatch, SetStateAction } from 'react';
import { useEffect } from 'react';
import type { WizardStep } from '@/components/agreements/WizardStepIndicator';
import type { AgreementWizardUrlParams } from '@/components/agreements/wizard/useAgreementWizardSetup';
import { useWizardOptionPrefill } from '@/components/agreements/wizard/useWizardOptionPrefill';
import {
	useWizardScheduledClassPrefill,
	useWizardSignupRequestPrefill,
	useWizardStudentPrefill,
	useWizardUrlCatalogPrefill,
} from '@/components/agreements/wizard/useWizardStudentPrefill';
import {
	useWizardOfferingOptions,
	useWizardOfferings,
	useWizardTeachers,
} from '@/components/agreements/wizard/wizardDataHooks';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';

interface UseAgreementWizardPrefillParams {
	urlParams: AgreementWizardUrlParams;
	step: WizardStep;
	form: WizardFormState;
	setForm: Dispatch<SetStateAction<WizardFormState>>;
}

export function useAgreementWizardPrefill(params: UseAgreementWizardPrefillParams) {
	useWizardStudentPrefill(
		params.urlParams.prefillStudentUserId,
		params.urlParams.prefillLessonTypeId,
		params.setForm,
	);
	useWizardSignupRequestPrefill(params.urlParams.fromRequestId, params.setForm);
	useWizardUrlCatalogPrefill(params.urlParams, params.setForm);
	useWizardScheduledClassPrefill(
		params.form.scheduledClassId ?? params.urlParams.prefillScheduledClassId,
		params.setForm,
	);
	const teachers = useWizardTeachers(params.step, params.form.lessonTypeId, params.form.scheduledClassId);
	const offerings = useWizardOfferings(params.form.lessonTypeId);
	const lessonTypeOptions = useWizardOfferingOptions(params.form.offeringId);
	useWizardOptionPrefill(
		params.form.offeringOptionId ?? params.urlParams.prefillOptionId,
		lessonTypeOptions,
		params.setForm,
	);

	useEffect(() => {
		if (params.form.offeringId || offerings.length !== 1) return;
		params.setForm((f) => (f.offeringId ? f : { ...f, offeringId: offerings[0].id }));
	}, [offerings, params.form.offeringId, params.setForm]);

	return { teachers, offerings, lessonTypeOptions };
}
