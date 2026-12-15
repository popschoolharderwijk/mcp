import type { ReactNode } from 'react';
import { DateOfBirthField } from '@/components/ui/date-of-birth-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MailtoEmailField } from '@/components/ui/mailto-email-field';
import { PhoneInput } from '@/components/ui/phone-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { AppRole } from '@/lib/roles';
import { roleLabels } from '@/lib/roles';
import { normalizeCompactText, normalizeTrimmedText } from '@/lib/text/normalizeText';
import { parseUserRoleSelectValue, type UserFormState } from '@/lib/users/userFormHelpers';

interface UserFormFieldsProps {
	form: UserFormState;
	isEditMode: boolean;
	roleLocked: boolean;
	roles: AppRole[];
	/** When true, the role select is not shown (create flows that assign roles elsewhere). */
	hideRole?: boolean;
	/** When false, fields are read-only. Default true. */
	canEdit?: boolean;
	avatar?: ReactNode;
	onFieldChange: (form: UserFormState) => void;
	onDateOfBirthDraftSyncedChange?: (synced: boolean) => void;
}

function UserNameAndContactFields({
	form,
	isEditMode,
	canEdit,
	updateField,
	onDateOfBirthDraftSyncedChange,
}: {
	form: UserFormState;
	isEditMode: boolean;
	canEdit: boolean;
	updateField: <K extends keyof UserFormState>(key: K, value: UserFormState[K]) => void;
	onDateOfBirthDraftSyncedChange?: (synced: boolean) => void;
}) {
	return (
		<div className="min-w-0 flex-1 space-y-4">
			<div className="grid grid-cols-2 gap-4">
				<div className="space-y-2">
					<Label htmlFor="user-first-name">Voornaam *</Label>
					<Input
						id="user-first-name"
						value={form.first_name}
						onChange={(e) => updateField('first_name', e.target.value)}
						onBlur={() => updateField('first_name', normalizeCompactText(form.first_name))}
						autoFocus={canEdit}
						disabled={!canEdit}
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="user-last-name">Achternaam *</Label>
					<Input
						id="user-last-name"
						value={form.last_name}
						onChange={(e) => updateField('last_name', e.target.value)}
						onBlur={() => updateField('last_name', normalizeCompactText(form.last_name))}
						disabled={!canEdit}
					/>
				</div>
			</div>
			<div className="grid grid-cols-2 gap-4">
				{isEditMode ? (
					<MailtoEmailField id="user-email" email={form.email} label="E-mail" />
				) : (
					<div className="space-y-2">
						<Label htmlFor="user-email">E-mail *</Label>
						<Input
							id="user-email"
							type="email"
							value={form.email}
							onChange={(e) => updateField('email', e.target.value)}
							onBlur={() => updateField('email', normalizeTrimmedText(form.email))}
							placeholder="gebruiker@voorbeeld.nl"
							disabled={!canEdit}
						/>
					</div>
				)}
				<DateOfBirthField
					id="user-dob"
					value={form.date_of_birth}
					onChange={(date_of_birth) => updateField('date_of_birth', date_of_birth)}
					onDraftSyncedChange={onDateOfBirthDraftSyncedChange}
					disabled={!canEdit}
				/>
			</div>
			<PhoneInput
				id="user-phone-number"
				label="Telefoonnummer"
				value={form.phone_number}
				onChange={(value) => updateField('phone_number', value)}
				onBlur={() => updateField('phone_number', normalizeTrimmedText(form.phone_number))}
				disabled={!canEdit}
			/>
		</div>
	);
}

export function UserRoleOptions({ roles }: { roles: AppRole[] }) {
	return roles.map((role) => {
		const config = roleLabels[role];
		const Icon = config.icon;
		return (
			<SelectItem key={role} value={role}>
				<span className="flex items-center gap-2">
					<Icon className="h-4 w-4" />
					{config.label}
				</span>
			</SelectItem>
		);
	});
}

function UserRoleLockedHint({ show }: { show: boolean }) {
	if (!show) return null;
	return <p className="text-xs text-muted-foreground">Je kunt de rol van een site_admin niet wijzigen.</p>;
}

function UserRoleField({
	form,
	roleLocked,
	roles,
	canEdit,
	updateField,
}: {
	form: UserFormState;
	roleLocked: boolean;
	roles: AppRole[];
	canEdit: boolean;
	updateField: <K extends keyof UserFormState>(key: K, value: UserFormState[K]) => void;
}) {
	return (
		<div className="space-y-2">
			<Label htmlFor="user-role">Rol</Label>
			<Select
				value={form.role ?? 'none'}
				onValueChange={(value) => updateField('role', parseUserRoleSelectValue(value))}
				disabled={!canEdit || roleLocked}
			>
				<SelectTrigger id="user-role">
					<SelectValue placeholder="Geen rol" />
				</SelectTrigger>
				<SelectContent>
					<SelectItem value="none">Geen rol</SelectItem>
					<UserRoleOptions roles={roles} />
				</SelectContent>
			</Select>
			<UserRoleLockedHint show={canEdit && roleLocked} />
		</div>
	);
}

export function UserFormFields({
	form,
	isEditMode,
	roleLocked,
	roles,
	hideRole = false,
	canEdit = true,
	avatar,
	onFieldChange,
	onDateOfBirthDraftSyncedChange,
}: UserFormFieldsProps) {
	const updateField = <K extends keyof UserFormState>(key: K, value: UserFormState[K]) => {
		onFieldChange({ ...form, [key]: value });
	};

	const nameAndContactFields = (
		<UserNameAndContactFields
			form={form}
			isEditMode={isEditMode}
			canEdit={canEdit}
			updateField={updateField}
			onDateOfBirthDraftSyncedChange={onDateOfBirthDraftSyncedChange}
		/>
	);

	return (
		<div className="space-y-4">
			{avatar ? (
				<div className="flex items-start gap-4">
					{avatar}
					{nameAndContactFields}
				</div>
			) : (
				nameAndContactFields
			)}
			{!hideRole && (
				<UserRoleField
					form={form}
					roleLocked={roleLocked}
					roles={roles}
					canEdit={canEdit}
					updateField={updateField}
				/>
			)}
		</div>
	);
}
