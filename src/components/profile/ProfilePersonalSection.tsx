import type { ChangeEvent } from 'react';
import { AccountProfileAvatarSection } from '@/components/account/AccountProfileAvatarSection';
import { ProfileFormSaveCard } from '@/components/profile/ProfileFormSaveCard';
import { ProfilePersonalFormFields } from '@/components/profile/ProfilePersonalFormFields';
import { useProfilePersonalSection } from '@/components/profile/useProfilePersonalSection';
import { SectionSkeleton } from '@/components/ui/page-skeleton';
import { reportDatePickerInputValidity } from '@/lib/date/datePickerHelpers';
import { getUserInitials } from '@/lib/user-initials';
import type { ProfilePersonalFields } from '@/types/profile-personal';

interface ProfilePersonalSectionProps {
	userId: string;
	canEdit: boolean;
	/** Student self-service locks DOB; privileged dossier editors keep it editable. Default follows canEdit. */
	canEditDateOfBirth?: boolean;
	initialPersonal?: Partial<ProfilePersonalFields> | null;
	onUpdate?: () => void;
	idPrefix?: string;
	/** Own account: plain email; dossier peek/admin: mailto. Default true (mailto). */
	emailAsMailto?: boolean;
}

function profilePersonalAvatar(params: {
	canEdit: boolean;
	avatarUrl: string | null;
	initials: string;
	saving: boolean;
	onUploadAvatar: (event: ChangeEvent<HTMLInputElement>) => void;
	onDeleteAvatar: () => void;
}) {
	if (!params.canEdit) return undefined;
	return (
		<AccountProfileAvatarSection
			profile={{ avatar_url: params.avatarUrl }}
			userInitials={params.initials}
			saving={params.saving}
			onUploadAvatar={params.onUploadAvatar}
			onDeleteAvatar={params.onDeleteAvatar}
		/>
	);
}

export function ProfilePersonalSection({
	userId,
	canEdit,
	canEditDateOfBirth = canEdit,
	initialPersonal,
	onUpdate,
	idPrefix = 'profile-personal',
	emailAsMailto = true,
}: ProfilePersonalSectionProps) {
	const {
		form,
		setForm,
		avatarUrl,
		loading,
		saving,
		avatarSaving,
		onSave,
		onUploadAvatar,
		onDeleteAvatar,
		hasChanges,
	} = useProfilePersonalSection(userId, initialPersonal, onUpdate, { canEditDateOfBirth });

	if (loading) return <SectionSkeleton />;

	const busy = saving || avatarSaving;
	const initials = getUserInitials({
		first_name: form.first_name,
		last_name: form.last_name,
		email: form.email,
	});

	const handleSave = () => {
		if (canEditDateOfBirth && !reportDatePickerInputValidity(`${idPrefix}-dob`)) return;
		void onSave();
	};

	return (
		<ProfileFormSaveCard
			title="Persoonlijke gegevens"
			saving={busy}
			onSave={handleSave}
			canEdit={canEdit}
			disabled={!hasChanges}
		>
			<ProfilePersonalFormFields
				idPrefix={idPrefix}
				form={form}
				onChange={setForm}
				disabled={!canEdit}
				canEditDateOfBirth={canEditDateOfBirth}
				emailAsMailto={emailAsMailto}
				avatar={profilePersonalAvatar({
					canEdit,
					avatarUrl,
					initials,
					saving: busy,
					onUploadAvatar: (e) => void onUploadAvatar(e),
					onDeleteAvatar: () => void onDeleteAvatar(),
				})}
			/>
		</ProfileFormSaveCard>
	);
}
