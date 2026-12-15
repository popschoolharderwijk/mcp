import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ProfileFormSaveCard } from '@/components/profile/ProfileFormSaveCard';
import { ProfilePersonalSection } from '@/components/profile/ProfilePersonalSection';
import { TeacherProfileCocFields } from '@/components/teachers/TeacherProfileCocFields';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { formatDateTimeShort } from '@/lib/date/date-format';
import { reportDatePickerInputValidity } from '@/lib/date/datePickerHelpers';
import {
	buildTeacherProfileUpdate,
	isTeacherProfileCocValid,
	type TeacherProfileSaveInput,
} from '@/lib/teachers/teacherProfileSectionHelpers';
import type { Teacher } from '@/types/teachers';

interface TeacherDetailProfileTabProps {
	targetTeacherUserId: string;
	teacherProfile: Teacher;
	canAccess: boolean;
	onProfileUpdate: () => void;
	/** Created/updated metadata. Default true on the detail page; false in peek. */
	includeExtras?: boolean;
}

type TeacherBioCocForm = {
	bio: string;
	cocIssuedOn: string;
	hasCoc: boolean;
};

function teacherBioCocFromProfile(teacherProfile: Teacher): TeacherBioCocForm {
	const cocIssuedOn = teacherProfile.coc_issued_on ?? '';
	return {
		bio: teacherProfile.bio ?? '',
		cocIssuedOn,
		hasCoc: Boolean(cocIssuedOn),
	};
}

function toTeacherBioSaveInput(form: TeacherBioCocForm): TeacherProfileSaveInput {
	return form;
}

function TeacherBioCocSection({
	teacherUserId,
	teacherProfile,
	canEdit,
	onUpdate,
}: {
	teacherUserId: string;
	teacherProfile: Teacher;
	canEdit: boolean;
	onUpdate: () => void;
}) {
	const [form, setForm] = useState(() => teacherBioCocFromProfile(teacherProfile));
	const [baseline, setBaseline] = useState(() => teacherBioCocFromProfile(teacherProfile));
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		const next = teacherBioCocFromProfile(teacherProfile);
		setForm(next);
		setBaseline(next);
	}, [teacherProfile]);

	const hasChanges =
		baseline.bio !== form.bio || baseline.hasCoc !== form.hasCoc || baseline.cocIssuedOn !== form.cocIssuedOn;

	const canSaveTeacherBioCoc = () => {
		if (form.hasCoc && !reportDatePickerInputValidity('coc-issued-on')) return false;
		if (isTeacherProfileCocValid(form)) return true;
		toast.error('Afgiftedatum van de VOG is verplicht');
		return false;
	};

	const onSave = async () => {
		if (!canSaveTeacherBioCoc()) return;
		setSaving(true);
		try {
			const { error } = await supabase
				.from('teachers')
				.update(buildTeacherProfileUpdate(toTeacherBioSaveInput(form)) as never)
				.eq('user_id', teacherUserId);
			if (error) {
				toast.error('Fout bij opslaan docentgegevens', { description: error.message });
				return;
			}
			setBaseline(form);
			toast.success('Docentgegevens bijgewerkt');
			onUpdate();
		} finally {
			setSaving(false);
		}
	};

	return (
		<ProfileFormSaveCard
			title="Docentgegevens"
			saving={saving}
			onSave={() => void onSave()}
			canEdit={canEdit}
			disabled={!hasChanges}
		>
			<div className="space-y-4">
				<div className="space-y-2">
					<Label htmlFor="teacher-bio">Biografie</Label>
					<Textarea
						id="teacher-bio"
						value={form.bio}
						onChange={(e) => setForm({ ...form, bio: e.target.value })}
						placeholder="Korte beschrijving van jezelf..."
						rows={3}
						disabled={!canEdit}
						className="resize-none"
					/>
				</div>
				<TeacherProfileCocFields
					form={form}
					canEdit={canEdit}
					onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
				/>
			</div>
		</ProfileFormSaveCard>
	);
}

export function TeacherDetailProfileTab({
	targetTeacherUserId,
	teacherProfile,
	canAccess,
	onProfileUpdate,
	includeExtras = true,
}: TeacherDetailProfileTabProps) {
	return (
		<div className="space-y-6">
			<ProfilePersonalSection
				userId={teacherProfile.user_id}
				canEdit={canAccess}
				initialPersonal={teacherProfile}
				onUpdate={onProfileUpdate}
				idPrefix="teacher-personal"
				emailAsMailto
			/>
			<TeacherBioCocSection
				teacherUserId={targetTeacherUserId}
				teacherProfile={teacherProfile}
				canEdit={canAccess}
				onUpdate={onProfileUpdate}
			/>
			{includeExtras ? (
				<div className="space-y-1 text-xs italic text-muted-foreground">
					<p>Aangemaakt: {formatDateTimeShort(new Date(teacherProfile.created_at))}</p>
					<p>Laatst bijgewerkt: {formatDateTimeShort(new Date(teacherProfile.updated_at))}</p>
				</div>
			) : null}
		</div>
	);
}
