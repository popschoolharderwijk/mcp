import { useEffect } from 'react';
import type { WizardFormState, WizardOptionSnapshot } from '@/components/agreements/wizard/wizardFormTypes';
import type { OfferingOptionSnapshot } from '@/types/lesson-agreements';

export function optionSnapshotFromOfferingOption(option: OfferingOptionSnapshot): WizardOptionSnapshot {
	return {
		id: option.id,
		offering_id: option.offering_id,
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_youth_cents: option.price_youth_cents,
		price_adult_cents: option.price_adult_cents,
	};
}

export function useWizardOptionPrefill(
	prefillOptionId: string | null,
	offeringOptions: OfferingOptionSnapshot[],
	setForm: React.Dispatch<React.SetStateAction<WizardFormState>>,
) {
	useEffect(() => {
		if (!prefillOptionId || offeringOptions.length === 0) return;
		setForm((f) => {
			if (f.selectedOptionSnapshot || f.scheduledClassId) return f;
			const option = offeringOptions.find((row) => row.id === prefillOptionId);
			if (!option) return f;
			return {
				...f,
				offeringOptionId: option.id,
				selectedOptionSnapshot: optionSnapshotFromOfferingOption(option),
			};
		});
	}, [prefillOptionId, offeringOptions, setForm]);
}
