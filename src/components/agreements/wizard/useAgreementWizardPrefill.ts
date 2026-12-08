import type { Dispatch, SetStateAction } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import type { WizardStep } from '@/components/agreements/WizardStepIndicator';
import type { AgreementWizardUrlParams } from '@/components/agreements/wizard/useAgreementWizardSetup';
import {
	useWizardOptionPrefill,
	useWizardOptionTariffSync,
} from '@/components/agreements/wizard/useWizardOptionPrefill';
import { useWizardStudentPrefill } from '@/components/agreements/wizard/useWizardStudentPrefill';
import { useWizardLessonTypeOptions, useWizardTeachers } from '@/components/agreements/wizard/wizardDataHooks';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';

interface UseAgreementWizardPrefillParams {
	urlParams: AgreementWizardUrlParams;
	step: WizardStep;
	form: WizardFormState;
	setForm: Dispatch<SetStateAction<WizardFormState>>;
}

export function useAgreementWizardPrefill(params: UseAgreementWizardPrefillParams) {
	const { settings } = useAppSettingsContext();
	const ageThresholdYears = settings.vat.age_threshold_years;
	useWizardStudentPrefill(
		params.urlParams.prefillStudentUserId,
		params.urlParams.prefillLessonTypeId,
		params.setForm,
	);
	const teachers = useWizardTeachers(params.step, params.form.lessonTypeId);
	const lessonTypeOptions = useWizardLessonTypeOptions(params.form.lessonTypeId);
	useWizardOptionPrefill(params.urlParams.prefillOptionId, lessonTypeOptions, params.setForm, ageThresholdYears);
	useWizardOptionTariffSync(
		lessonTypeOptions,
		params.form.user?.date_of_birth,
		params.form.startDate,
		params.setForm,
		ageThresholdYears,
	);

	return { teachers, lessonTypeOptions };
}
