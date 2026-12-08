import { useEffect, useState } from 'react';
import { PeriodStepContent } from '@/components/agreements/PeriodStepContent';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormDialogFooter } from '@/components/ui/form-dialog-footer';
import {
	type AgreementPeriodDraft,
	agreementPeriodFromRow,
	canSaveAgreementPeriod,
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

	useEffect(() => {
		if (!open) return;
		setDraft(agreementPeriodFromRow(agreement));
	}, [open, agreement]);

	const canSave = canSaveAgreementPeriod(agreement, draft);

	const handleSave = async () => {
		if (!canSave) return;
		setSaving(true);
		const ok = await updateAgreementPeriod(agreement.id, draft);
		setSaving(false);
		if (!ok) return;
		onOpenChange(false);
		onSaved();
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Bewerken</DialogTitle>
				</DialogHeader>
				<PeriodStepContent
					startDate={draft.startDate}
					endDate={draft.endDate}
					onStartDateChange={(startDate) => setDraft((prev) => ({ ...prev, startDate: startDate ?? '' }))}
					onEndDateChange={(endDate) => setDraft((prev) => ({ ...prev, endDate: endDate ?? '' }))}
				/>
				<FormDialogFooter
					isEditing
					saving={saving}
					disabled={!canSave}
					onCancel={() => onOpenChange(false)}
					onSave={() => {
						void handleSave();
					}}
				/>
			</DialogContent>
		</Dialog>
	);
}
