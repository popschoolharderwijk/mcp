import { useEffect } from 'react';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import { resolvePrefillOptionSnapshot, resolveUpdatedOptionTariffSnapshot } from '@/lib/billing/ageTariff';
import type { LessonTypeOptionSnapshot } from '@/types/lesson-agreements';

export function useWizardOptionPrefill(
	prefillOptionId: string | null,
	lessonTypeOptions: LessonTypeOptionSnapshot[],
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
	ageThresholdYears?: number,
) {
	useEffect(() => {
		if (!prefillOptionId || lessonTypeOptions.length === 0) return;
		setForm((f) => {
			const snapshot = resolvePrefillOptionSnapshot({
				hasSelectedSnapshot: Boolean(f.selectedOptionSnapshot),
				prefillOptionId,
				options: lessonTypeOptions,
				dateOfBirth: f.user?.date_of_birth,
				onDate: f.startDate,
				ageThresholdYears,
			});
			if (!snapshot) return f;
			return { ...f, selectedOptionSnapshot: snapshot };
		});
	}, [prefillOptionId, lessonTypeOptions, setForm, ageThresholdYears]);
}

/** Keep selected option price in sync when student DOB or start date changes. */
export function useWizardOptionTariffSync(
	lessonTypeOptions: LessonTypeOptionSnapshot[],
	dateOfBirth: string | null | undefined,
	startDate: string,
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
	ageThresholdYears?: number,
) {
	useEffect(() => {
		setForm((f) => {
			if (!f.selectedOptionSnapshot) return f;
			const next = resolveUpdatedOptionTariffSnapshot({
				options: lessonTypeOptions,
				current: f.selectedOptionSnapshot,
				dateOfBirth,
				onDate: startDate,
				ageThresholdYears,
			});
			if (!next) return f;
			return { ...f, selectedOptionSnapshot: next };
		});
	}, [lessonTypeOptions, dateOfBirth, startDate, setForm, ageThresholdYears]);
}
