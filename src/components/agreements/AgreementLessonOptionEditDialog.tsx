import { useEffect, useState } from 'react';
import { useWizardLessonTypeOptions } from '@/components/agreements/wizard/wizardDataHooks';
import { LessonTypeOptionSelect, type OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormDialogFooter } from '@/components/ui/form-dialog-footer';
import { Label } from '@/components/ui/label';
import {
	agreementOptionSnapshotFromRow,
	hasAgreementLessonOptionChanged,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { updateAgreementLessonOption } from '@/lib/agreements/agreementDetailEditSave';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementLessonOptionEditDialogProps {
	open: boolean;
	agreement: AgreementTableRow;
	onOpenChange: (open: boolean) => void;
	onSaved: () => void;
}

export function AgreementLessonOptionEditDialog({
	open,
	agreement,
	onOpenChange,
	onSaved,
}: AgreementLessonOptionEditDialogProps) {
	const options = useWizardLessonTypeOptions(open ? agreement.lesson_type_id : null);
	const [snapshot, setSnapshot] = useState<OptionSnapshot>(() => agreementOptionSnapshotFromRow(agreement));
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (!open) return;
		setSnapshot(agreementOptionSnapshotFromRow(agreement));
	}, [open, agreement]);

	const canSave = hasAgreementLessonOptionChanged(agreement, snapshot);

	const handleSave = async () => {
		if (!canSave) return;
		setSaving(true);
		const ok = await updateAgreementLessonOption(agreement.id, snapshot);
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
				<div className="space-y-2 py-2">
					<Label htmlFor="agreement-lesson-option">Optie (duur, frequentie, prijs)</Label>
					<LessonTypeOptionSelect
						id="agreement-lesson-option"
						options={options}
						value={snapshot}
						onChange={(next) => {
							if (next) setSnapshot(next);
						}}
					/>
				</div>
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
