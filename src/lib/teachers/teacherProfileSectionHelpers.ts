import { normalizeTrimmedTextOrNull } from '@/lib/text/normalizeText';

export interface TeacherProfileSaveInput {
	bio: string;
	cocIssuedOn: string;
	hasCoc: boolean;
}

/** When VOG is off, persist NULL; when on, require a non-empty issue date. */
export function isTeacherProfileCocValid(input: Pick<TeacherProfileSaveInput, 'hasCoc' | 'cocIssuedOn'>): boolean {
	if (!input.hasCoc) return true;
	return Boolean(input.cocIssuedOn.trim());
}

export function buildTeacherProfileUpdate(input: TeacherProfileSaveInput) {
	return {
		bio: normalizeTrimmedTextOrNull(input.bio),
		coc_issued_on: input.hasCoc ? input.cocIssuedOn || null : null,
	};
}
