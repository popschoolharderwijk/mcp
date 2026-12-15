import { isValidNlPhone } from '@/lib/profile/phoneHelpers';
import { getRequiredProfileNamesError } from '@/lib/profile/requiredProfileNamesHelpers';
import { normalizeCompactText, normalizeTrimmedText } from '@/lib/text/normalizeText';
import type { ProfilePersonalFields, ProfilePersonalFormState } from '@/types/profile-personal';

export const PROFILE_PERSONAL_SELECT = 'first_name, last_name, email, phone_number, date_of_birth, avatar_url' as const;

const emptyProfilePersonalForm: ProfilePersonalFormState = {
	first_name: '',
	last_name: '',
	email: '',
	phone_number: '',
	date_of_birth: null,
};

export function profilePersonalFormFromFields(
	fields: Partial<ProfilePersonalFields> | null | undefined,
): ProfilePersonalFormState {
	return {
		first_name: normalizeCompactText(fields?.first_name ?? ''),
		last_name: normalizeCompactText(fields?.last_name ?? ''),
		email: normalizeTrimmedText(fields?.email ?? ''),
		phone_number: normalizeTrimmedText(fields?.phone_number ?? ''),
		date_of_birth: fields?.date_of_birth ?? null,
	};
}

function trimProfilePersonalForm(form: ProfilePersonalFormState): ProfilePersonalFormState {
	return {
		first_name: normalizeCompactText(form.first_name),
		last_name: normalizeCompactText(form.last_name),
		email: normalizeTrimmedText(form.email),
		phone_number: normalizeTrimmedText(form.phone_number),
		date_of_birth: form.date_of_birth || null,
	};
}

export function buildProfilePersonalUpdateFields(
	form: ProfilePersonalFormState,
	options: { includeDateOfBirth?: boolean } = {},
) {
	const trimmed = trimProfilePersonalForm(form);
	const fields: {
		first_name: string;
		last_name: string;
		phone_number: string | null;
		date_of_birth?: string | null;
	} = {
		first_name: trimmed.first_name,
		last_name: trimmed.last_name,
		phone_number: trimmed.phone_number || null,
	};
	if (options.includeDateOfBirth !== false) {
		fields.date_of_birth = trimmed.date_of_birth;
	}
	return fields;
}

export function getProfilePersonalValidationError(form: ProfilePersonalFormState): string | null {
	const trimmed = trimProfilePersonalForm(form);
	const namesError = getRequiredProfileNamesError(trimmed.first_name, trimmed.last_name);
	if (namesError) return namesError;
	if (trimmed.phone_number && !isValidNlPhone(trimmed.phone_number)) {
		return 'Telefoonnummer moet 10 cijfers bevatten';
	}
	return null;
}

export function hasProfilePersonalFormChanges(
	baseline: ProfilePersonalFormState,
	form: ProfilePersonalFormState,
	options: { includeDateOfBirth?: boolean } = {},
): boolean {
	const a = trimProfilePersonalForm(baseline);
	const b = trimProfilePersonalForm(form);
	const includeDateOfBirth = options.includeDateOfBirth !== false;
	return (
		a.first_name !== b.first_name ||
		a.last_name !== b.last_name ||
		a.phone_number !== b.phone_number ||
		(includeDateOfBirth && a.date_of_birth !== b.date_of_birth)
	);
}

/** Gate save before IO: invalid DOB draft or field validation. */
export function resolveProfilePersonalSaveError(params: {
	form: ProfilePersonalFormState;
	canEditDateOfBirth: boolean;
	dateOfBirthDraftSynced: boolean;
}): string | null {
	if (params.canEditDateOfBirth && params.dateOfBirthDraftSynced === false) {
		return 'Geboortedatum is ongeldig';
	}
	return getProfilePersonalValidationError(params.form);
}

export function nextProfilePersonalBaselineAfterSave(
	form: ProfilePersonalFormState,
	baseline: ProfilePersonalFormState,
	canEditDateOfBirth: boolean,
): ProfilePersonalFormState {
	if (canEditDateOfBirth) return form;
	return { ...form, date_of_birth: baseline.date_of_birth };
}

type ProfilePersonalBootstrap = {
	hasInitial: boolean;
	form: ProfilePersonalFormState;
	avatarUrl: string | null;
	loading: boolean;
};

export function resolveProfilePersonalBootstrap(
	initialPersonal?: Partial<ProfilePersonalFields> | null,
): ProfilePersonalBootstrap {
	const hasInitial = initialPersonal != null;
	return {
		hasInitial,
		form: hasInitial ? profilePersonalFormFromFields(initialPersonal) : emptyProfilePersonalForm,
		avatarUrl: initialPersonal?.avatar_url ?? null,
		loading: !hasInitial,
	};
}

/** Stable primitive key so referential-only parent object churn does not reset the form. */
export function profilePersonalValueKey(initialPersonal?: Partial<ProfilePersonalFields> | null): string | null {
	if (initialPersonal == null) return null;
	return [
		initialPersonal.first_name ?? '',
		initialPersonal.last_name ?? '',
		initialPersonal.email ?? '',
		initialPersonal.phone_number ?? '',
		initialPersonal.date_of_birth ?? '',
		initialPersonal.avatar_url ?? '',
	].join('\u0001');
}

export function profilePersonalFormFromValueKey(key: string): {
	form: ProfilePersonalFormState;
	avatarUrl: string | null;
} {
	const [first_name, last_name, email, phone_number, date_of_birth, avatar_url] = key.split('\u0001');
	return {
		form: profilePersonalFormFromFields({
			first_name,
			last_name,
			email,
			phone_number,
			date_of_birth: date_of_birth || null,
			avatar_url: avatar_url || null,
		}),
		avatarUrl: avatar_url || null,
	};
}
