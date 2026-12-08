import { useEffect } from 'react';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import { resolveLessonOptionPriceEuros } from '@/lib/billing/ageTariff';
import type { LessonTypeOptionSnapshot } from '@/types/lesson-agreements';

function buildTariffSnapshot(option: LessonTypeOptionSnapshot, dateOfBirth: string | null | undefined, onDate: string) {
	const price_per_lesson = resolveLessonOptionPriceEuros({
		option,
		dateOfBirth,
		onDate,
	});
	if (price_per_lesson == null) return null;
	return {
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_per_lesson,
	};
}

export function useWizardOptionPrefill(
	prefillOptionId: string | null,
	lessonTypeOptions: LessonTypeOptionSnapshot[],
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!prefillOptionId || lessonTypeOptions.length === 0) return;
		setForm((f) => {
			if (f.selectedOptionSnapshot) return f;
			const opt = lessonTypeOptions.find((o) => o.id === prefillOptionId);
			if (!opt) return f;
			const snapshot = buildTariffSnapshot(opt, f.user?.date_of_birth, f.startDate);
			if (!snapshot) return f;
			return { ...f, selectedOptionSnapshot: snapshot };
		});
	}, [prefillOptionId, lessonTypeOptions, setForm]);
}

/** Keep selected option price in sync when student DOB or start date changes. */
export function useWizardOptionTariffSync(
	lessonTypeOptions: LessonTypeOptionSnapshot[],
	dateOfBirth: string | null | undefined,
	startDate: string,
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		setForm((f) => {
			if (!f.selectedOptionSnapshot) return f;
			const opt = lessonTypeOptions.find(
				(o) =>
					o.duration_minutes === f.selectedOptionSnapshot?.duration_minutes &&
					o.frequency === f.selectedOptionSnapshot?.frequency,
			);
			if (!opt) return f;
			const snapshot = buildTariffSnapshot(opt, dateOfBirth, startDate);
			if (!snapshot) return f;
			if (snapshot.price_per_lesson === f.selectedOptionSnapshot.price_per_lesson) return f;
			return { ...f, selectedOptionSnapshot: snapshot };
		});
	}, [lessonTypeOptions, dateOfBirth, startDate, setForm]);
}
