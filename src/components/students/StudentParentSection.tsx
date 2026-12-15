import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ProfileFormSaveCard } from '@/components/profile/ProfileFormSaveCard';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SectionSkeleton } from '@/components/ui/page-skeleton';
import { PhoneInput } from '@/components/ui/phone-input';
import { supabase } from '@/integrations/supabase/client';
import {
	buildStudentParentUpdateFields,
	getStudentParentSaveError,
	hasStudentParentFormChanges,
	type StudentParentFields,
	studentParentFormFromFields,
	studentParentFormFromValueKey,
	studentParentValueKey,
} from '@/lib/students/studentParentSectionHelpers';
import { normalizeCompactText, normalizeTrimmedText } from '@/lib/text/normalizeText';

interface StudentParentSectionProps {
	userId: string;
	canEdit: boolean;
	initialParent?: Partial<StudentParentFields> | null;
	onUpdate?: () => void;
	idPrefix?: string;
}

export function StudentParentSection({
	userId,
	canEdit,
	initialParent,
	onUpdate,
	idPrefix = 'student-parent',
}: StudentParentSectionProps) {
	const hasInitial = initialParent != null;
	const [form, setForm] = useState(() => studentParentFormFromFields(initialParent));
	const [baseline, setBaseline] = useState(() => studentParentFormFromFields(initialParent));
	const [loading, setLoading] = useState(!hasInitial);
	const [saving, setSaving] = useState(false);
	const valueKey = studentParentValueKey(initialParent);

	useEffect(() => {
		if (valueKey != null) {
			const next = studentParentFormFromValueKey(valueKey);
			setForm(next);
			setBaseline(next);
			setLoading(false);
			return;
		}

		setLoading(true);
		void supabase
			.from('students')
			.select('parent_name, parent_email, parent_phone_number')
			.eq('user_id', userId)
			.maybeSingle()
			.then(({ data, error }) => {
				if (error) {
					console.error('Error loading parent data:', error);
					toast.error('Fout bij laden ouder/voogd');
					setLoading(false);
					return;
				}
				const next = studentParentFormFromFields(data);
				setForm(next);
				setBaseline(next);
				setLoading(false);
			});
	}, [userId, valueKey]);

	const onSave = async () => {
		const saveError = getStudentParentSaveError(form);
		if (saveError) {
			toast.error(saveError);
			return;
		}
		setSaving(true);
		try {
			const updateFields = buildStudentParentUpdateFields(form);
			const { error } = await supabase.from('students').update(updateFields).eq('user_id', userId);
			if (error) {
				toast.error('Fout bij opslaan ouder/voogd', { description: error.message });
				return;
			}
			setBaseline(studentParentFormFromFields(updateFields));
			toast.success('Ouder/voogd bijgewerkt');
			onUpdate?.();
		} finally {
			setSaving(false);
		}
	};

	if (loading) return <SectionSkeleton />;

	return (
		<ProfileFormSaveCard
			title="Ouder/voogd gegevens"
			saving={saving}
			onSave={() => void onSave()}
			canEdit={canEdit}
			disabled={!hasStudentParentFormChanges(baseline, form)}
		>
			<div className="space-y-3">
				<div className="grid gap-4 sm:grid-cols-2">
					<div className="space-y-1.5">
						<Label htmlFor={`${idPrefix}-name`}>Naam</Label>
						<Input
							id={`${idPrefix}-name`}
							name="parent-name"
							autoComplete="off"
							value={form.parent_name}
							onChange={(e) => setForm({ ...form, parent_name: e.target.value })}
							onBlur={() =>
								setForm((current) => ({
									...current,
									parent_name: normalizeCompactText(current.parent_name),
								}))
							}
							placeholder="Jan Jansen"
							disabled={!canEdit}
						/>
					</div>
					<div className="space-y-1.5">
						<Label htmlFor={`${idPrefix}-email`}>E-mail</Label>
						<Input
							id={`${idPrefix}-email`}
							name="parent-email"
							type="email"
							autoComplete="off"
							value={form.parent_email}
							onChange={(e) => setForm({ ...form, parent_email: e.target.value })}
							onBlur={() =>
								setForm((current) => ({
									...current,
									parent_email: normalizeTrimmedText(current.parent_email),
								}))
							}
							placeholder="ouder@voorbeeld.nl"
							disabled={!canEdit}
						/>
					</div>
				</div>
				<PhoneInput
					id={`${idPrefix}-phone`}
					label="Telefoonnummer"
					autoComplete="off"
					value={form.parent_phone_number}
					onChange={(value) => setForm({ ...form, parent_phone_number: value })}
					onBlur={() =>
						setForm((current) => ({
							...current,
							parent_phone_number: normalizeTrimmedText(current.parent_phone_number),
						}))
					}
					disabled={!canEdit}
				/>
			</div>
		</ProfileFormSaveCard>
	);
}
