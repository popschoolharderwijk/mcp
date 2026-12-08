import { useEffect, useState } from 'react';
import {
	AgreementDetailEditDialogShell,
	runAgreementDetailEditSave,
} from '@/components/agreements/AgreementDetailEditDialogShell';
import { useWizardLessonTypeOptions } from '@/components/agreements/wizard/wizardDataHooks';
import { LessonTypeOptionSelect, type OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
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
					save: () => updateAgreementLessonOption(agreement.id, snapshot),
					onOpenChange,
					onSaved,
				});
			}}
		>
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
		</AgreementDetailEditDialogShell>
	);
}
