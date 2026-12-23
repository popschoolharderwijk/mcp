import { useEffect } from 'react';
import type { WizardFormState, WizardOptionSnapshot } from '@/components/agreements/wizard/wizardFormTypes';
import type { LessonFormOptionSnapshot } from '@/types/lesson-agreements';

export function optionSnapshotFromLessonFormOption(option: LessonFormOptionSnapshot): WizardOptionSnapshot {
	return {
		id: option.id,
		lesson_form_id: option.lesson_form_id,
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_youth_cents: option.price_youth_cents,
		price_adult_cents: option.price_adult_cents,
	};
}

export function useWizardOptionPrefill(
	prefillOptionId: string | null,
	lessonFormOptions: LessonFormOptionSnapshot[],
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!prefillOptionId || lessonFormOptions.length === 0) return;
		setForm((f) => {
			if (f.selectedOptionSnapshot || f.scheduledClassId) return f;
			const option = lessonFormOptions.find((row) => row.id === prefillOptionId);
			if (!option) return f;
			return {
				...f,
				lessonFormOptionId: option.id,
				selectedOptionSnapshot: optionSnapshotFromLessonFormOption(option),
			};
		});
	}, [prefillOptionId, lessonFormOptions, setForm]);
}
