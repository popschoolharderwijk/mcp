import type { ReactNode } from 'react';
import { DateOfBirthField } from '@/components/ui/date-of-birth-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MailtoEmailField } from '@/components/ui/mailto-email-field';
import { PhoneInput } from '@/components/ui/phone-input';
import { normalizeCompactText, normalizeTrimmedText } from '@/lib/text/normalizeText';
import type { ProfilePersonalFormState } from '@/types/profile-personal';

interface ProfilePersonalFormFieldsProps {
	form: ProfilePersonalFormState;
	onChange: (next: ProfilePersonalFormState) => void;
	disabled?: boolean;
	/** When false, date of birth stays visible but not editable (e.g. student self-service). */
	canEditDateOfBirth?: boolean;
	idPrefix?: string;
	/** When true, show mailto link; when false (own account), plain read-only email + help. */
	emailAsMailto?: boolean;
	avatar?: ReactNode;
}

function ProfilePersonalEmailField(params: { idPrefix: string; email: string; emailAsMailto: boolean }) {
	if (params.emailAsMailto) {
		return <MailtoEmailField id={`${params.idPrefix}-email`} email={params.email} label="E-mail" />;
	}
	return (
		<div className="space-y-2">
			<Label htmlFor={`${params.idPrefix}-email`}>E-mail</Label>
			<Input
				id={`${params.idPrefix}-email`}
				name="email"
				type="email"
				autoComplete="email"
				value={params.email}
				readOnly
				disabled
				aria-describedby={`${params.idPrefix}-email-help`}
			/>
			<p id={`${params.idPrefix}-email-help`} className="text-xs text-muted-foreground">
				Gekoppeld aan je login. Neem contact op met de administratie om dit te wijzigen.
			</p>
		</div>
	);
}

function ProfilePersonalDobField(params: {
	idPrefix: string;
	value: string | null;
	disabled: boolean;
	canEditDateOfBirth: boolean;
	onChange: (value: string | null) => void;
}) {
	if (params.canEditDateOfBirth) {
		return (
			<DateOfBirthField
				id={`${params.idPrefix}-dob`}
				value={params.value}
				onChange={params.onChange}
				disabled={params.disabled}
			/>
		);
	}

	const helpId = `${params.idPrefix}-dob-help`;
	return (
		<div className="space-y-2">
			<DateOfBirthField
				id={`${params.idPrefix}-dob`}
				value={params.value}
				onChange={params.onChange}
				disabled
				aria-describedby={params.disabled ? undefined : helpId}
			/>
			{params.disabled ? null : (
				<p id={helpId} className="text-xs text-muted-foreground">
					Alleen de administratie kan de geboortedatum wijzigen.
				</p>
			)}
		</div>
	);
}

export function ProfilePersonalFormFields({
	form,
	onChange,
	disabled = false,
	canEditDateOfBirth = true,
	idPrefix = 'profile-personal',
	emailAsMailto = true,
	avatar,
}: ProfilePersonalFormFieldsProps) {
	const update = <K extends keyof ProfilePersonalFormState>(key: K, value: ProfilePersonalFormState[K]) => {
		onChange({ ...form, [key]: value });
	};

	const nameAndContact = (
		<div className="min-w-0 flex-1 space-y-4">
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-first-name`}>Voornaam *</Label>
					<Input
						id={`${idPrefix}-first-name`}
						name="given-name"
						autoComplete="given-name"
						value={form.first_name}
						onChange={(e) => update('first_name', e.target.value)}
						onBlur={() => update('first_name', normalizeCompactText(form.first_name))}
						disabled={disabled}
						required
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor={`${idPrefix}-last-name`}>Achternaam *</Label>
					<Input
						id={`${idPrefix}-last-name`}
						name="family-name"
						autoComplete="family-name"
						value={form.last_name}
						onChange={(e) => update('last_name', e.target.value)}
						onBlur={() => update('last_name', normalizeCompactText(form.last_name))}
						disabled={disabled}
						required
					/>
				</div>
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				<ProfilePersonalEmailField idPrefix={idPrefix} email={form.email} emailAsMailto={emailAsMailto} />
				<ProfilePersonalDobField
					idPrefix={idPrefix}
					value={form.date_of_birth}
					disabled={disabled}
					canEditDateOfBirth={canEditDateOfBirth}
					onChange={(date_of_birth) => update('date_of_birth', date_of_birth)}
				/>
			</div>
			<PhoneInput
				id={`${idPrefix}-phone`}
				name="tel"
				autoComplete="tel"
				label="Telefoonnummer"
				value={form.phone_number}
				onChange={(value) => update('phone_number', value)}
				onBlur={() => update('phone_number', normalizeTrimmedText(form.phone_number))}
				disabled={disabled}
			/>
		</div>
	);

	if (!avatar) return nameAndContact;

	return (
		<div className="flex items-start gap-4">
			{avatar}
			{nameAndContact}
		</div>
	);
}
