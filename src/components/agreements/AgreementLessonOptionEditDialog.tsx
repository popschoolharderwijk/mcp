import { useEffect, useState } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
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
import { resolveUpdatedOptionTariffSnapshot } from '@/lib/billing/ageTariff';
import type { AgreementTableRow } from '@/types/lesson-agreements';

interface AgreementLessonOptionEditDialogProps {
	open: boolean;
	agreement: AgreementTableRow;
	onOpenChange: (open: boolean) => void;
	onSaved: () => void;
}

function studentDobFromAgreement(agreement: AgreementTableRow): {
	dateOfBirth: string | null;
	dobLoaded: boolean;
} {
	if (agreement.student.date_of_birth !== undefined) {
		return { dateOfBirth: agreement.student.date_of_birth, dobLoaded: true };
	}
	return { dateOfBirth: null, dobLoaded: false };
}

export function AgreementLessonOptionEditDialog({
	open,
	agreement,
	onOpenChange,
	onSaved,
}: AgreementLessonOptionEditDialogProps) {
	const { settings } = useAppSettingsContext();
	const ageThresholdYears = settings.vat.age_threshold_years;
	const options = useWizardLessonTypeOptions(open ? agreement.scheduled_class_id : null);
	const initialDob = studentDobFromAgreement(agreement);
	const [dateOfBirth, setDateOfBirth] = useState<string | null>(initialDob.dateOfBirth);
	const [dobLoaded, setDobLoaded] = useState(initialDob.dobLoaded);
	const [snapshot, setSnapshot] = useState<OptionSnapshot>(() =>
		agreementOptionSnapshotFromRow(agreement, initialDob.dateOfBirth, ageThresholdYears),
	);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (!open) return;
		const fromAgreement = studentDobFromAgreement(agreement);
		setSnapshot(agreementOptionSnapshotFromRow(agreement, fromAgreement.dateOfBirth, ageThresholdYears));
		if (fromAgreement.dobLoaded) {
			setDateOfBirth(fromAgreement.dateOfBirth);
			setDobLoaded(true);
			return;
		}
		setDobLoaded(false);
		let cancelled = false;
		void supabase
			.from('profiles')
			.select('date_of_birth')
			.eq('user_id', agreement.student_user_id)
			.maybeSingle()
			.then(({ data }) => {
				if (cancelled) return;
				setDateOfBirth(data?.date_of_birth ?? null);
				setDobLoaded(true);
			});
		return () => {
			cancelled = true;
		};
	}, [open, agreement, ageThresholdYears]);

	useEffect(() => {
		if (!open || !dobLoaded || options.length === 0) return;
		setSnapshot((current) => {
			const next = resolveUpdatedOptionTariffSnapshot({
				options,
				current,
				dateOfBirth,
				onDate: agreement.start_date,
				ageThresholdYears,
			});
			return next ?? current;
		});
	}, [open, dobLoaded, options, dateOfBirth, agreement.start_date, ageThresholdYears]);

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
					ageThresholdYears={ageThresholdYears}
					onChange={(next) => {
						if (next) setSnapshot(next);
					}}
				/>
			</div>
		</AgreementDetailEditDialogShell>
	);
}
