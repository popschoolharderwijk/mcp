import { normalizeCompactText } from '@/lib/text/normalizeText';

export type RequiredProfileNameField = 'first_name' | 'last_name';

export const REQUIRED_PROFILE_NAME_MESSAGES = {
	first_name: 'Voornaam is verplicht',
	last_name: 'Achternaam is verplicht',
} as const satisfies Record<RequiredProfileNameField, string>;

/** Returns which required name field is blank after compact normalization. */
export function getMissingRequiredProfileNameField(
	firstName: string | null | undefined,
	lastName: string | null | undefined,
): RequiredProfileNameField | null {
	if (!normalizeCompactText(firstName ?? '')) return 'first_name';
	if (!normalizeCompactText(lastName ?? '')) return 'last_name';
	return null;
}

/** Dutch validation message when first or last name is blank after compact normalization. */
export function getRequiredProfileNamesError(
	firstName: string | null | undefined,
	lastName: string | null | undefined,
): string | null {
	const field = getMissingRequiredProfileNameField(firstName, lastName);
	if (!field) return null;
	return REQUIRED_PROFILE_NAME_MESSAGES[field];
}
