import { useEffect, useState } from 'react';
import { ProfileFormSaveCard } from '@/components/profile/ProfileFormSaveCard';
import { ProfilePersonalSection } from '@/components/profile/ProfilePersonalSection';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { UserRoleOptions } from '@/components/users/UserFormFields';
import { UserRoleChangeConfirmDialog } from '@/components/users/UserRoleChangeConfirmDialog';
import { useAuth } from '@/hooks/useAuth';
import type { AppRole } from '@/lib/roles';
import { submitUserRoleChange } from '@/lib/users/submitUserForm';
import { buildUserFormStateForOpen } from '@/lib/users/userFormDialogHelpers';
import {
	assignableRoles,
	emptyUserForm,
	isUserRoleLocked,
	parseUserRoleSelectValue,
	shouldConfirmUserRoleChange,
	type UserFormState,
} from '@/lib/users/userFormHelpers';
import type { UserWithRole } from '@/lib/users/usersPageHelpers';

interface UserProfileSectionProps {
	user: UserWithRole;
	onUpdate: () => void;
	canEdit?: boolean;
}

function userRoleLockedHint(show: boolean) {
	if (!show) return null;
	return <p className="text-xs text-muted-foreground">Je kunt de rol van een site_admin niet wijzigen.</p>;
}

function UserRoleSaveCard(params: {
	canEdit: boolean;
	roleForm: UserFormState;
	roleBaseline: UserFormState;
	roleLocked: boolean;
	roles: AppRole[];
	savingRole: boolean;
	onRoleChange: (role: AppRole | null) => void;
	onSaveRole: () => void;
}) {
	const selectDisabled = !params.canEdit || params.roleLocked;
	return (
		<ProfileFormSaveCard
			title="Rol"
			saving={params.savingRole}
			onSave={params.onSaveRole}
			canEdit={params.canEdit}
			disabled={params.roleBaseline.role === params.roleForm.role}
		>
			<div className="space-y-2">
				<Label htmlFor="user-role">Rol</Label>
				<Select
					value={params.roleForm.role ?? 'none'}
					onValueChange={(value) => params.onRoleChange(parseUserRoleSelectValue(value))}
					disabled={selectDisabled}
				>
					<SelectTrigger id="user-role">
						<SelectValue placeholder="Geen rol" />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="none">Geen rol</SelectItem>
						<UserRoleOptions roles={params.roles} />
					</SelectContent>
				</Select>
				{userRoleLockedHint(params.canEdit && params.roleLocked)}
			</div>
		</ProfileFormSaveCard>
	);
}

export function UserProfileSection({ user, onUpdate, canEdit = true }: UserProfileSectionProps) {
	const { isAdmin, isSiteAdmin } = useAuth();
	const [roleForm, setRoleForm] = useState<UserFormState>(() => buildUserFormStateForOpen(user, emptyUserForm));
	const [roleBaseline, setRoleBaseline] = useState<UserFormState>(() =>
		buildUserFormStateForOpen(user, emptyUserForm),
	);
	const [savingRole, setSavingRole] = useState(false);
	const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);

	useEffect(() => {
		const next = buildUserFormStateForOpen(user, emptyUserForm);
		setRoleForm(next);
		setRoleBaseline(next);
		setRoleConfirmOpen(false);
	}, [user]);

	const roleLocked = isUserRoleLocked(true, isAdmin, isSiteAdmin, user.role);
	const roles = assignableRoles(isSiteAdmin);

	const performRoleSave = async () => {
		setSavingRole(true);
		try {
			const result = await submitUserRoleChange({
				userId: user.user_id,
				newRole: roleForm.role,
				currentRole: user.role,
				isSiteAdmin,
			});
			if (result.ok) {
				setRoleBaseline(roleForm);
				onUpdate();
			}
		} finally {
			setSavingRole(false);
		}
	};

	const onSaveRole = () => {
		if (shouldConfirmUserRoleChange(true, roleBaseline.role, roleForm.role)) {
			setRoleConfirmOpen(true);
			return;
		}
		void performRoleSave();
	};

	return (
		<div className="space-y-6">
			<ProfilePersonalSection
				userId={user.user_id}
				canEdit={canEdit}
				initialPersonal={user}
				onUpdate={onUpdate}
				idPrefix="user-personal"
				emailAsMailto
			/>

			<UserRoleSaveCard
				canEdit={canEdit}
				roleForm={roleForm}
				roleBaseline={roleBaseline}
				roleLocked={roleLocked}
				roles={roles}
				savingRole={savingRole}
				onRoleChange={(role) => setRoleForm({ ...roleForm, role })}
				onSaveRole={onSaveRole}
			/>

			<UserRoleChangeConfirmDialog
				open={roleConfirmOpen}
				onOpenChange={setRoleConfirmOpen}
				fromRole={roleBaseline.role}
				toRole={roleForm.role}
				onConfirm={performRoleSave}
			/>
		</div>
	);
}
