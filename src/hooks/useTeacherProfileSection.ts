import { type ChangeEvent, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { deleteProfileAvatar, takeAvatarFileFromInput, uploadProfileAvatar } from '@/lib/account/profileAvatarActions';
import { fetchTeacherProfile } from '@/lib/teachers/fetchTeacherProfile';
import {
	applyTeacherProfileSaveFeedback,
	runTeacherProfileSave,
	teacherProfileSaveFeedback,
} from '@/lib/teachers/teacherProfileSaveActionHelpers';
import {
	applyTeacherProfileInitials,
	createTeacherProfileFormState,
	hasTeacherProfileFormChanges,
	mapLoadedTeacherProfile,
	shouldFetchTeacherProfile,
	shouldStartProfileLoading,
	type TeacherProfileFormValues,
	type TeacherProfileInitials,
} from '@/lib/teachers/teacherProfileSectionHelpers';

export interface UseTeacherProfileSectionParams {
	teacherUserId: string;
	user_id: string;
	canEdit: boolean;
	onUpdate?: () => void;
	initialBio?: string | null;
	initialFirstName?: string | null;
	initialLastName?: string | null;
	initialEmail?: string | null;
	initialPhoneNumber?: string | null;
	initialDateOfBirth?: string | null;
	initialAvatarUrl?: string | null;
	initialCocIssuedOn?: string | null;
}

async function maybeUploadAvatar(canEdit: boolean, userId: string, event: ChangeEvent<HTMLInputElement>) {
	if (!canEdit) return null;
	const file = takeAvatarFileFromInput(event);
	if (!file) return null;
	return uploadProfileAvatar(userId, file);
}

async function maybeDeleteAvatar(canEdit: boolean, userId: string) {
	if (!canEdit) return false;
	return deleteProfileAvatar(userId);
}

export function useTeacherProfileSection({
	teacherUserId,
	user_id,
	canEdit,
	onUpdate,
	initialBio,
	initialFirstName,
	initialLastName,
	initialEmail,
	initialPhoneNumber,
	initialDateOfBirth,
	initialAvatarUrl,
	initialCocIssuedOn,
}: UseTeacherProfileSectionParams) {
	const { user } = useAuth();
	const profileInitials: TeacherProfileInitials = useMemo(
		() => ({
			initialBio,
			initialFirstName,
			initialLastName,
			initialEmail,
			initialPhoneNumber,
			initialDateOfBirth,
			initialCocIssuedOn,
		}),
		[
			initialBio,
			initialFirstName,
			initialLastName,
			initialEmail,
			initialPhoneNumber,
			initialDateOfBirth,
			initialCocIssuedOn,
		],
	);

	const [form, setForm] = useState<TeacherProfileFormValues>(() => createTeacherProfileFormState(profileInitials));
	const [baseline, setBaseline] = useState<TeacherProfileFormValues>(() =>
		createTeacherProfileFormState(profileInitials),
	);
	const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl ?? null);
	const [loading, setLoading] = useState(shouldStartProfileLoading(profileInitials));
	const [saving, setSaving] = useState(false);
	const [avatarSaving, setAvatarSaving] = useState(false);
	const [cocIssuedOnDraftSynced, setCocIssuedOnDraftSynced] = useState(true);
	const [dateOfBirthDraftSynced, setDateOfBirthDraftSynced] = useState(true);

	useEffect(() => {
		setAvatarUrl(initialAvatarUrl ?? null);
	}, [initialAvatarUrl]);

	useEffect(() => {
		if (!shouldFetchTeacherProfile(profileInitials, teacherUserId, user_id)) return;

		setLoading(true);
		void fetchTeacherProfile(teacherUserId)
			.then((teacher) => {
				if (!teacher) {
					toast.error('Fout bij laden profiel');
					setLoading(false);
					return;
				}
				const loaded = mapLoadedTeacherProfile(
					{ bio: teacher.bio, coc_issued_on: teacher.coc_issued_on },
					{
						first_name: teacher.first_name,
						last_name: teacher.last_name,
						email: teacher.email,
						phone_number: teacher.phone_number,
						date_of_birth: teacher.date_of_birth ?? null,
					},
				);
				const next = {
					bio: loaded.bio,
					cocIssuedOn: loaded.cocIssuedOn,
					hasCoc: loaded.hasCoc,
					firstName: loaded.firstName,
					lastName: loaded.lastName,
					email: loaded.email,
					phoneNumber: loaded.phoneNumber,
					dateOfBirth: loaded.dateOfBirth,
				};
				setForm(next);
				setBaseline(next);
				setAvatarUrl(teacher.avatar_url);
				setCocIssuedOnDraftSynced(true);
				setDateOfBirthDraftSynced(true);
				setLoading(false);
			})
			.catch((error) => {
				console.error('Error loading profile:', error);
				toast.error('Fout bij laden profiel');
				setLoading(false);
			});
	}, [profileInitials, teacherUserId, user_id]);

	useEffect(() => {
		setForm((current) => applyTeacherProfileInitials(current, profileInitials));
		setBaseline((current) => applyTeacherProfileInitials(current, profileInitials));
		setCocIssuedOnDraftSynced(true);
		setDateOfBirthDraftSynced(true);
	}, [profileInitials]);

	const runAction = async () => {
		setSaving(true);
		const result = await runTeacherProfileSave({
			supabase,
			teacherUserId,
			userId: user_id,
			canEdit,
			hasUser: !!user,
			form,
			cocIssuedOnDraftSynced,
		});
		setSaving(false);

		applyTeacherProfileSaveFeedback(teacherProfileSaveFeedback(result), {
			onValidation: (message) => toast.error(message),
			onError: (label, message) => {
				console.error(`Error updating ${label}:`, message);
				toast.error(`Fout bij bijwerken ${label}`, { description: message });
			},
			onSuccess: () => {
				toast.success('Profiel bijgewerkt');
				onUpdate?.();
			},
		});
	};

	const onUploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
		setAvatarSaving(true);
		const result = await maybeUploadAvatar(canEdit, user_id, event);
		setAvatarSaving(false);
		if (!result?.ok) return;
		setAvatarUrl(result.avatarUrl);
		onUpdate?.();
	};

	const onDeleteAvatar = async () => {
		setAvatarSaving(true);
		const deleted = await maybeDeleteAvatar(canEdit, user_id);
		setAvatarSaving(false);
		if (!deleted) return;
		setAvatarUrl(null);
		onUpdate?.();
	};

	return {
		loading,
		form,
		setForm,
		avatarUrl,
		saving,
		avatarSaving,
		cocIssuedOnDraftSynced,
		setCocIssuedOnDraftSynced,
		dateOfBirthDraftSynced,
		setDateOfBirthDraftSynced,
		hasChanges: hasTeacherProfileFormChanges(baseline, form),
		runAction,
		onUploadAvatar,
		onDeleteAvatar,
	};
}
