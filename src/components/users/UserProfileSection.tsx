import { type ChangeEvent, useEffect, useState } from 'react';
import { AccountProfileAvatarSection } from '@/components/account/AccountProfileAvatarSection';
import { ProfileFormSaveCard } from '@/components/profile/ProfileFormSaveCard';
import { UserFormFields } from '@/components/users/UserFormFields';
import { UserRoleChangeConfirmDialog } from '@/components/users/UserRoleChangeConfirmDialog';
import { useAuth } from '@/hooks/useAuth';
import { deleteProfileAvatar, takeAvatarFileFromInput, uploadProfileAvatar } from '@/lib/account/profileAvatarActions';
import { getUserInitials } from '@/lib/user-initials';
import { submitUserForm } from '@/lib/users/submitUserForm';
import { buildUserFormStateForOpen } from '@/lib/users/userFormDialogHelpers';
import {
	assignableRoles,
	emptyUserForm,
	isUserRoleLocked,
	resolveUserFormSubmitDisabled,
	shouldConfirmUserRoleChange,
	type UserFormState,
} from '@/lib/users/userFormHelpers';
import type { UserWithRole } from '@/lib/users/usersPageHelpers';

interface UserProfileSectionProps {
	user: UserWithRole;
	onUpdate: () => void;
	canEdit?: boolean;
}

export function UserProfileSection({ user, onUpdate, canEdit = true }: UserProfileSectionProps) {
	const { isAdmin, isSiteAdmin } = useAuth();
	const [form, setForm] = useState<UserFormState>(() => buildUserFormStateForOpen(user, emptyUserForm));
	const [baseline, setBaseline] = useState<UserFormState>(() => buildUserFormStateForOpen(user, emptyUserForm));
	const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatar_url);
	const [saving, setSaving] = useState(false);
	const [avatarSaving, setAvatarSaving] = useState(false);
	const [dateOfBirthDraftSynced, setDateOfBirthDraftSynced] = useState(true);
	const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);

	useEffect(() => {
		const next = buildUserFormStateForOpen(user, emptyUserForm);
		setForm(next);
		setBaseline(next);
		setAvatarUrl(user.avatar_url);
		setDateOfBirthDraftSynced(true);
		setRoleConfirmOpen(false);
	}, [user]);

	const roleLocked = isUserRoleLocked(true, isAdmin, isSiteAdmin, user.role);
	const roles = assignableRoles(isSiteAdmin);
	const saveDisabled = resolveUserFormSubmitDisabled(true, form, baseline, dateOfBirthDraftSynced);

	const performSave = async () => {
		setSaving(true);
		try {
			const result = await submitUserForm(form, isSiteAdmin, {
				user_id: user.user_id,
				role: user.role,
			});
			if (result.ok) {
				setBaseline(form);
				onUpdate();
			}
		} finally {
			setSaving(false);
		}
	};

	const onSave = () => {
		if (shouldConfirmUserRoleChange(true, baseline.role, form.role)) {
			setRoleConfirmOpen(true);
			return;
		}
		void performSave();
	};

	const onUploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
		const file = takeAvatarFileFromInput(event);
		if (!file) return;
		setAvatarSaving(true);
		const result = await uploadProfileAvatar(user.user_id, file);
		if (result.ok) {
			setAvatarUrl(result.avatarUrl);
			onUpdate();
		}
		setAvatarSaving(false);
	};

	const onDeleteAvatar = async () => {
		setAvatarSaving(true);
		if (await deleteProfileAvatar(user.user_id)) {
			setAvatarUrl(null);
			onUpdate();
		}
		setAvatarSaving(false);
	};

	const initials = getUserInitials({
		first_name: form.first_name,
		last_name: form.last_name,
		email: form.email,
	});

	return (
		<>
			<ProfileFormSaveCard
				title="Persoonlijke gegevens"
				saving={saving || avatarSaving}
				onSave={onSave}
				canEdit={canEdit}
				disabled={saveDisabled}
			>
				<UserFormFields
					form={form}
					isEditMode
					roleLocked={roleLocked}
					roles={roles}
					canEdit={canEdit}
					onFieldChange={setForm}
					onDateOfBirthDraftSyncedChange={setDateOfBirthDraftSynced}
					avatar={
						canEdit ? (
							<AccountProfileAvatarSection
								profile={{ avatar_url: avatarUrl }}
								userInitials={initials}
								saving={saving || avatarSaving}
								onUploadAvatar={(e) => void onUploadAvatar(e)}
								onDeleteAvatar={() => void onDeleteAvatar()}
							/>
						) : undefined
					}
				/>
			</ProfileFormSaveCard>
			<UserRoleChangeConfirmDialog
				open={roleConfirmOpen}
				onOpenChange={setRoleConfirmOpen}
				fromRole={baseline.role}
				toRole={form.role}
				onConfirm={performSave}
			/>
		</>
	);
}
