import { useEffect, useState } from 'react';
import {
	AgreementDetailEditDialogShell,
	runAgreementDetailEditSave,
} from '@/components/agreements/AgreementDetailEditDialogShell';
import { useWizardLessonTypeOptions } from '@/components/agreements/wizard/wizardDataHooks';
import { LessonTypeOptionSelect, type OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import {
	agreementOptionSnapshotFromRow,
	hasAgreementLessonOptionChanged,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { updateAgreementLessonOption } from '@/lib/agreements/agreementDetailEditSave';
import { resolveLessonOptionPriceEuros } from '@/lib/billing/ageTariff';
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
	const [dateOfBirth, setDateOfBirth] = useState<string | null>(null);
	const [snapshot, setSnapshot] = useState<OptionSnapshot>(() => agreementOptionSnapshotFromRow(agreement));
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (!open) return;
		setSnapshot(agreementOptionSnapshotFromRow(agreement));
		void supabase
			.from('profiles')
			.select('date_of_birth')
			.eq('user_id', agreement.student_user_id)
			.maybeSingle()
			.then(({ data }) => {
				setDateOfBirth(data?.date_of_birth ?? null);
			});
	}, [open, agreement]);

	useEffect(() => {
		if (!open || options.length === 0) return;
		setSnapshot((current) => {
			const opt = options.find(
				(o) => o.duration_minutes === current.duration_minutes && o.frequency === current.frequency,
			);
			if (!opt) return current;
			const price_per_lesson = resolveLessonOptionPriceEuros({
				option: opt,
				dateOfBirth,
				onDate: agreement.start_date,
			});
			if (price_per_lesson == null || price_per_lesson === current.price_per_lesson) return current;
			return { ...current, price_per_lesson };
		});
	}, [open, options, dateOfBirth, agreement.start_date]);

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
					dateOfBirth={dateOfBirth}
					onDate={agreement.start_date}
					onChange={(next) => {
						if (next) setSnapshot(next);
					}}
				/>
			</div>
		</AgreementDetailEditDialogShell>
	);
}
