import { useEffect, useState } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import {
	AgreementDetailEditDialogShell,
	runAgreementDetailEditSave,
} from '@/components/agreements/AgreementDetailEditDialogShell';
import { PeriodStepContent } from '@/components/agreements/PeriodStepContent';
import {
	type AgreementPeriodDraft,
	agreementPeriodFromRow,
	canSaveAgreementPeriod,
	commitmentEndForPeriodDraft,
	hasAgreementStripeSchedule,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { updateAgreementPeriod } from '@/lib/agreements/agreementDetailEditSave';
import { reportDatePickerInputValidity } from '@/lib/date/datePickerHelpers';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementPeriodEditDialogProps {
	open: boolean;
	agreement: AgreementTableRow;
	onOpenChange: (open: boolean) => void;
	onSaved: () => void;
}

export function AgreementPeriodEditDialog({ open, agreement, onOpenChange, onSaved }: AgreementPeriodEditDialogProps) {
	const { settings } = useAppSettingsContext();
	const [draft, setDraft] = useState<AgreementPeriodDraft>(() => agreementPeriodFromRow(agreement));
	const [saving, setSaving] = useState(false);
	const stripeLinked = hasAgreementStripeSchedule(agreement);

	useEffect(() => {
		if (!open) return;
		setDraft(agreementPeriodFromRow(agreement));
	}, [open, agreement]);

	const minCommitmentMonths = settings.agreements.min_commitment_months;
	const commitmentEnd = commitmentEndForPeriodDraft(draft, agreement, minCommitmentMonths);
	const canSave = canSaveAgreementPeriod(agreement, draft, minCommitmentMonths);

	return (
		<AgreementDetailEditDialogShell
			open={open}
			onOpenChange={onOpenChange}
			saving={saving}
			canSave={canSave}
			onSave={() => {
				if (!reportDatePickerInputValidity('wizard-start')) return;
				if (!reportDatePickerInputValidity('wizard-end')) return;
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
				minCommitmentMonths={minCommitmentMonths}
				commitmentEnd={commitmentEnd}
				onStartDateChange={(startDate) => {
					if (stripeLinked) return;
					setDraft((prev) => ({ ...prev, startDate: startDate ?? '' }));
				}}
				onEndDateChange={(endDate) => setDraft((prev) => ({ ...prev, endDate: endDate ?? '' }))}
			/>
		</AgreementDetailEditDialogShell>
	);
}
