import { useEffect, useState } from 'react';
import {
	AgreementDetailEditDialogShell,
	runAgreementDetailEditSave,
} from '@/components/agreements/AgreementDetailEditDialogShell';
import { PeriodStepContent } from '@/components/agreements/PeriodStepContent';
import {
	type AgreementPeriodDraft,
	agreementPeriodFromRow,
	canSaveAgreementPeriod,
	hasAgreementStripeSchedule,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { updateAgreementPeriod } from '@/lib/agreements/agreementDetailEditSave';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementPeriodEditDialogProps {
	open: boolean;
	agreement: AgreementTableRow;
	onOpenChange: (open: boolean) => void;
	onSaved: () => void;
}

export function AgreementPeriodEditDialog({ open, agreement, onOpenChange, onSaved }: AgreementPeriodEditDialogProps) {
	const [draft, setDraft] = useState<AgreementPeriodDraft>(() => agreementPeriodFromRow(agreement));
	const [saving, setSaving] = useState(false);
	const stripeLinked = hasAgreementStripeSchedule(agreement);

	useEffect(() => {
		if (!open) return;
		setDraft(agreementPeriodFromRow(agreement));
	}, [open, agreement]);

	const canSave = canSaveAgreementPeriod(agreement, draft);

	return (
		<AgreementDetailEditDialogShell
			open={open}
			onOpenChange={onOpenChange}
			saving={saving}
			canSave={canSave}
			onSave={() => {
				void runAgreementDetailEditSave({
					canSave,
					setSaving,
					save: () => updateAgreementPeriod(agreement.id, draft),
					onOpenChange,
					onSaved,
				});
			}}
		>
			<PeriodStepContent
				startDate={draft.startDate}
				endDate={draft.endDate}
				startDateDisabled={stripeLinked}
				startDateHint={
					stripeLinked
						? 'Startdatum ligt vast door de gekoppelde Stripe-facturering. Alleen de einddatum kan worden gewijzigd.'
						: undefined
				}
				onStartDateChange={(startDate) => {
					if (stripeLinked) return;
					setDraft((prev) => ({ ...prev, startDate: startDate ?? '' }));
				}}
				onEndDateChange={(endDate) => setDraft((prev) => ({ ...prev, endDate: endDate ?? '' }))}
			/>
		</AgreementDetailEditDialogShell>
	);
}
