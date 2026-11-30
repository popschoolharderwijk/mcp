import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { SubmitButton } from '@/components/ui/submit-button';
import { UserFormFields } from '@/components/users/UserFormFields';
import { UserRoleChangeConfirmDialog } from '@/components/users/UserRoleChangeConfirmDialog';
import { useAuth } from '@/hooks/useAuth';
import type { AppRole } from '@/lib/roles';
import { submitUserForm } from '@/lib/users/submitUserForm';
import {
	buildUserFormStateForOpen,
	handleUserFormDialogCancel,
	handleUserFormDialogOpenChange,
	runUserFormDialogSubmit,
} from '@/lib/users/userFormDialogHelpers';
import {
	assignableRoles,
	emptyUserForm,
	getUserFormDialogCopy,
	isUserRoleLocked,
	resolveUserFormSubmitDisabled,
	shouldConfirmUserRoleChange,
	type UserFormState,
} from '@/lib/users/userFormHelpers';
import type { User } from '@/types/users';

interface UserData {
	user_id: string;
	email: string;
	first_name: string | null;
	last_name: string | null;
	phone_number: string | null;
	date_of_birth?: string | null;
	role: AppRole | null;
}

interface UserFormDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSuccess: (createdUser?: User) => void;
	user?: UserData;
	/** Hide the role field (e.g. create-from-select flows that assign roles elsewhere). */
	hideRole?: boolean;
}

export function UserFormDialog({ open, onOpenChange, onSuccess, user, hideRole = false }: UserFormDialogProps) {
	const { isAdmin, isSiteAdmin } = useAuth();
	const isEditMode = !!user;
	const [form, setForm] = useState<UserFormState>(emptyUserForm);
	const [saving, setSaving] = useState(false);
	const [dateOfBirthDraftSynced, setDateOfBirthDraftSynced] = useState(true);
	const [roleConfirmOpen, setRoleConfirmOpen] = useState(false);

	useEffect(() => {
		if (!open) return;
		setForm(buildUserFormStateForOpen(user, emptyUserForm));
		setDateOfBirthDraftSynced(true);
		setRoleConfirmOpen(false);
	}, [open, user]);

	const performSubmit = async () => {
		setSaving(true);
		try {
			await runUserFormDialogSubmit({
				form,
				isSiteAdmin,
				isEditMode,
				editUser: user,
				setForm,
				emptyForm: emptyUserForm,
				onOpenChange,
				onSuccess,
				submitUserForm,
			});
		} finally {
			setSaving(false);
		}
	};

	const handleSubmit = () => {
		if (shouldConfirmUserRoleChange(isEditMode, user?.role, form.role)) {
			setRoleConfirmOpen(true);
			return;
		}
		void performSubmit();
	};

	const { dialogTitle, dialogDescription, submitLabel, savingLabel } = getUserFormDialogCopy(isEditMode, form);
	const roleLocked = isUserRoleLocked(isEditMode, isAdmin, isSiteAdmin, user?.role);
	const roles = assignableRoles(isSiteAdmin);
	const initialForm = buildUserFormStateForOpen(user, emptyUserForm);
	const submitDisabled = resolveUserFormSubmitDisabled(isEditMode, form, initialForm, dateOfBirthDraftSynced);

	return (
		<>
			<Dialog
				open={open}
				onOpenChange={(newOpen) =>
					handleUserFormDialogOpenChange(saving, newOpen, setForm, emptyUserForm, onOpenChange)
				}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{dialogTitle}</DialogTitle>
						<DialogDescription>{dialogDescription}</DialogDescription>
					</DialogHeader>
					<UserFormFields
						form={form}
						isEditMode={isEditMode}
						roleLocked={roleLocked}
						roles={roles}
						hideRole={hideRole}
						onFieldChange={setForm}
						onDateOfBirthDraftSyncedChange={setDateOfBirthDraftSynced}
					/>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => handleUserFormDialogCancel(saving, setForm, emptyUserForm, onOpenChange)}
							disabled={saving}
						>
							Annuleren
						</Button>
						<SubmitButton
							variant="default"
							onClick={handleSubmit}
							loading={saving}
							loadingLabel={savingLabel}
							disabled={submitDisabled}
						>
							{submitLabel}
						</SubmitButton>
					</DialogFooter>
				</DialogContent>
			</Dialog>
			<UserRoleChangeConfirmDialog
				open={roleConfirmOpen}
				onOpenChange={setRoleConfirmOpen}
				fromRole={user?.role ?? null}
				toRole={form.role}
				onConfirm={performSubmit}
			/>
		</>
	);
}
