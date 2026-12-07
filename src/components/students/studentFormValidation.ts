import { isValidEmail, isValidPhone, type StudentFormState } from '@/components/students/studentFormTypes';
import { getProfileAddressValidationError } from '@/lib/profile/profileAddressHelpers';
import { getRequiredProfileNamesError } from '@/lib/profile/requiredProfileNamesHelpers';

export type StudentFormSaveScope = 'profile' | 'parent' | 'address';

function getPersonalContactValidationError(form: StudentFormState): string | null {
	const namesError = getRequiredProfileNamesError(form.first_name, form.last_name);
	if (namesError) return namesError;
	if (form.email && !isValidEmail(form.email)) {
		return 'Ongeldig emailadres';
	}
	if (form.phone_number && !isValidPhone(form.phone_number)) {
		return 'Telefoonnummer moet 10 cijfers bevatten';
	}
	return null;
}

function getParentContactValidationError(form: StudentFormState): string | null {
	if (form.parent_phone_number && !isValidPhone(form.parent_phone_number)) {
		return 'Ouder telefoonnummer moet 10 cijfers bevatten';
	}
	return null;
}

export function getStudentProfileTabValidationError(form: StudentFormState): string | null {
	return getPersonalContactValidationError(form);
}

export function getStudentParentTabValidationError(form: StudentFormState): string | null {
	return getParentContactValidationError(form);
}

export function getStudentAddressTabValidationError(form: StudentFormState): string | null {
	return getProfileAddressValidationError(form);
}

function getValidationErrorForScope(form: StudentFormState, scope: StudentFormSaveScope): string | null {
	if (scope === 'parent') return getStudentParentTabValidationError(form);
	if (scope === 'address') return getStudentAddressTabValidationError(form);
	return getStudentProfileTabValidationError(form);
}

/** Toast message when save should be blocked; null when validation passes. */
export function resolveStudentProfileSaveValidationError(params: {
	form: StudentFormState;
	scope: StudentFormSaveScope;
	dateOfBirthDraftSynced?: boolean;
}): string | null {
	if (params.scope === 'profile' && params.dateOfBirthDraftSynced === false) {
		return 'Geboortedatum is ongeldig';
	}
	return getValidationErrorForScope(params.form, params.scope);
}
