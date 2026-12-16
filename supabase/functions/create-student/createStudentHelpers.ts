import { UUID_RE } from '../_shared/http/http.ts';
import { getRequiredProfileNamesError, isValidCreateUserEmail } from '../_shared/users/createUserValidation.ts';
import { compactOrNull, trimOrNull } from '../_shared/util/normalizeTextHelpers.ts';

export type CreateStudentMode = 'new-user' | 'existing-user';

export interface CreateStudentRequestBody {
	mode: CreateStudentMode;
	existing_user_id?: string;
	email: string;
	first_name?: string;
	last_name?: string;
	phone_number?: string;
	date_of_birth?: string | null;
	parent_name?: string | null;
	parent_email?: string | null;
	parent_phone_number?: string | null;
}

export function validateCreateStudentBody(body: CreateStudentRequestBody): string | null {
	const email = (body.email ?? '').trim();
	if (!email) return 'Email is verplicht';
	if (!isValidCreateUserEmail(email)) return 'Ongeldig e-mailadres';
	if (body.mode !== 'new-user' && body.mode !== 'existing-user') return 'Ongeldige modus';
	if (body.mode === 'existing-user') {
		if (!body.existing_user_id) return 'Selecteer een gebruiker';
		if (!UUID_RE.test(body.existing_user_id)) return 'Ongeldige gebruiker';
	}
	if (body.mode === 'new-user') {
		const namesError = getRequiredProfileNamesError(body.first_name, body.last_name);
		if (namesError) return namesError;
	}
	return null;
}

export function buildStudentRowFields(body: CreateStudentRequestBody) {
	return {
		parent_name: compactOrNull(body.parent_name),
		parent_email: trimOrNull(body.parent_email),
		parent_phone_number: trimOrNull(body.parent_phone_number),
	};
}

export function buildStudentProfileFields(body: CreateStudentRequestBody) {
	const firstName = compactOrNull(body.first_name);
	const lastName = compactOrNull(body.last_name);
	return {
		...(firstName ? { first_name: firstName } : {}),
		...(lastName ? { last_name: lastName } : {}),
		phone_number: trimOrNull(body.phone_number),
		date_of_birth: body.date_of_birth ?? null,
	};
}

export function buildStudentAuthCreatePayload(body: CreateStudentRequestBody) {
	return {
		email: body.email.trim(),
		email_confirm: true,
		user_metadata: {
			first_name: compactOrNull(body.first_name) ?? '',
			last_name: compactOrNull(body.last_name) ?? '',
		},
	};
}

export function resolveExistingStudentUserId(body: CreateStudentRequestBody): string | null {
	if (body.mode === 'existing-user' && body.existing_user_id) return body.existing_user_id;
	return null;
}
