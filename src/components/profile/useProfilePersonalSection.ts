import { type ChangeEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { dispatchProfileUpdated } from '@/lib/account/persistence';
import { deleteProfileAvatar, takeAvatarFileFromInput, uploadProfileAvatar } from '@/lib/account/profileAvatarActions';
import {
	buildProfilePersonalUpdateFields,
	hasProfilePersonalFormChanges,
	nextProfilePersonalBaselineAfterSave,
	PROFILE_PERSONAL_SELECT,
	profilePersonalFormFromFields,
	profilePersonalFormFromValueKey,
	profilePersonalValueKey,
	resolveProfilePersonalBootstrap,
	resolveProfilePersonalSaveError,
} from '@/lib/profile/profilePersonalHelpers';
import type { ProfilePersonalFields, ProfilePersonalFormState } from '@/types/profile-personal';

async function loadProfilePersonal(userId: string): Promise<{
	form: ProfilePersonalFormState;
	avatarUrl: string | null;
}> {
	const { data, error } = await supabase
		.from('profiles')
		.select(PROFILE_PERSONAL_SELECT)
		.eq('user_id', userId)
		.single();

	if (error) throw error;
	const row = data as unknown as ProfilePersonalFields;
	return {
		form: profilePersonalFormFromFields(row),
		avatarUrl: row.avatar_url,
	};
}

export function useProfilePersonalSection(
	userId: string,
	initialPersonal?: Partial<ProfilePersonalFields> | null,
	onUpdate?: () => void,
	options: { canEditDateOfBirth?: boolean } = {},
) {
	const canEditDateOfBirth = options.canEditDateOfBirth !== false;
	const bootstrap = resolveProfilePersonalBootstrap(initialPersonal);
	const [form, setForm] = useState<ProfilePersonalFormState>(() => bootstrap.form);
	const [baseline, setBaseline] = useState<ProfilePersonalFormState>(() => bootstrap.form);
	const [avatarUrl, setAvatarUrl] = useState<string | null>(bootstrap.avatarUrl);
	const [loading, setLoading] = useState(bootstrap.loading);
	const [saving, setSaving] = useState(false);
	const [avatarSaving, setAvatarSaving] = useState(false);
	const [dateOfBirthDraftSynced, setDateOfBirthDraftSynced] = useState(true);
	const personalKey = profilePersonalValueKey(initialPersonal);

	useEffect(() => {
		if (personalKey != null) {
			const next = profilePersonalFormFromValueKey(personalKey);
			setForm(next.form);
			setBaseline(next.form);
			setAvatarUrl(next.avatarUrl);
			setDateOfBirthDraftSynced(true);
			setLoading(false);
			return;
		}

		setLoading(true);
		void loadProfilePersonal(userId)
			.then((loaded) => {
				setForm(loaded.form);
				setBaseline(loaded.form);
				setAvatarUrl(loaded.avatarUrl);
				setLoading(false);
			})
			.catch((error) => {
				console.error('Error loading profile:', error);
				toast.error('Fout bij laden profiel');
				setLoading(false);
			});
	}, [personalKey, userId]);

	const onSave = async () => {
		const saveError = resolveProfilePersonalSaveError({
			form,
			canEditDateOfBirth,
			dateOfBirthDraftSynced,
		});
		if (saveError) {
			toast.error(saveError);
			return;
		}

		setSaving(true);
		try {
			const updateFields = buildProfilePersonalUpdateFields(form, { includeDateOfBirth: canEditDateOfBirth });
			const { error } = await supabase
				.from('profiles')
				.update(updateFields as never)
				.eq('user_id', userId);

			if (error) {
				toast.error('Fout bij opslaan profiel', { description: error.message });
				return;
			}
			setBaseline(nextProfilePersonalBaselineAfterSave(form, baseline, canEditDateOfBirth));
			dispatchProfileUpdated();
			toast.success('Profiel bijgewerkt');
			onUpdate?.();
		} finally {
			setSaving(false);
		}
	};

	const onUploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = takeAvatarFileFromInput(event);
		if (!file) return;
		setAvatarSaving(true);
		const result = await uploadProfileAvatar(userId, file);
		if (result.ok) {
			setAvatarUrl(result.avatarUrl);
			onUpdate?.();
		}
		setAvatarSaving(false);
	};

	const onDeleteAvatar = async () => {
		setAvatarSaving(true);
		if (await deleteProfileAvatar(userId)) {
			setAvatarUrl(null);
			onUpdate?.();
		}
		setAvatarSaving(false);
	};

	return {
		form,
		setForm,
		avatarUrl,
		loading,
		saving,
		avatarSaving,
		dateOfBirthDraftSynced,
		setDateOfBirthDraftSynced,
		onSave,
		onUploadAvatar,
		onDeleteAvatar,
		hasChanges: hasProfilePersonalFormChanges(baseline, form, { includeDateOfBirth: canEditDateOfBirth }),
	};
}
