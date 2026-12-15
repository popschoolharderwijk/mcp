import { isValidNlPhone } from '@/lib/profile/phoneHelpers';
import {
	normalizeCompactText,
	normalizeCompactTextOrNull,
	normalizeTrimmedText,
	normalizeTrimmedTextOrNull,
} from '@/lib/text/normalizeText';

export type StudentParentFields = {
	parent_name: string | null;
	parent_email: string | null;
	parent_phone_number: string | null;
};

export type StudentParentFormState = {
	parent_name: string;
	parent_email: string;
	parent_phone_number: string;
};

export function studentParentFormFromFields(fields?: Partial<StudentParentFields> | null): StudentParentFormState {
	return {
		parent_name: normalizeCompactText(fields?.parent_name ?? ''),
		parent_email: normalizeTrimmedText(fields?.parent_email ?? ''),
		parent_phone_number: normalizeTrimmedText(fields?.parent_phone_number ?? ''),
	};
}

export function studentParentValueKey(fields?: Partial<StudentParentFields> | null): string | null {
	if (fields == null) return null;
	return [fields.parent_name ?? '', fields.parent_email ?? '', fields.parent_phone_number ?? ''].join('\u0001');
}

export function studentParentFormFromValueKey(key: string): StudentParentFormState {
	const [parent_name, parent_email, parent_phone_number] = key.split('\u0001');
	return studentParentFormFromFields({ parent_name, parent_email, parent_phone_number });
}

export function getStudentParentSaveError(form: StudentParentFormState): string | null {
	if (form.parent_phone_number && !isValidNlPhone(form.parent_phone_number)) {
		return 'Ouder telefoonnummer moet 10 cijfers bevatten';
	}
	return null;
}

export function buildStudentParentUpdateFields(form: StudentParentFormState): StudentParentFields {
	return {
		parent_name: normalizeCompactTextOrNull(form.parent_name),
		parent_email: normalizeTrimmedTextOrNull(form.parent_email),
		parent_phone_number: normalizeTrimmedTextOrNull(form.parent_phone_number),
	};
}

export function hasStudentParentFormChanges(baseline: StudentParentFormState, form: StudentParentFormState): boolean {
	const left = buildStudentParentUpdateFields(baseline);
	const right = buildStudentParentUpdateFields(form);
	return (
		left.parent_name !== right.parent_name ||
		left.parent_email !== right.parent_email ||
		left.parent_phone_number !== right.parent_phone_number
	);
}
