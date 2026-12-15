import type { StudentFormMode, StudentFormState } from '@/components/students/studentFormTypes';
import { studentParentFields, studentProfilePersonalFields } from '@/components/students/studentFormTypes';
import { normalizeCompactText, normalizeTrimmedText } from '@/lib/text/normalizeText';

type StudentSubmitError = { ok: false; title: string; description?: string };
type StudentSubmitSuccess = { ok: true; userId?: string };
export type StudentSubmitResult = StudentSubmitError | StudentSubmitSuccess;

export function buildCreateStudentPayload(
	form: StudentFormState,
	mode: StudentFormMode,
	selectedUserId: string | null,
) {
	const email = normalizeTrimmedText(form.email);
	const firstName = normalizeCompactText(form.first_name);
	const lastName = normalizeCompactText(form.last_name);
	const phoneNumber = normalizeTrimmedText(form.phone_number);
	return {
		mode,
		existing_user_id: mode === 'existing-user' ? (selectedUserId ?? undefined) : undefined,
		email,
		first_name: firstName || undefined,
		last_name: lastName || undefined,
		phone_number: phoneNumber || undefined,
		...studentProfilePersonalFields(form),
		...studentParentFields(form),
	};
}

export function resolveCreateStudentInvokeResult(data: unknown): StudentSubmitResult {
	const payload = data as { error?: string; user_id?: string } | null;
	if (payload?.error) {
		return {
			ok: false,
			title: 'Fout bij aanmaken leerling',
			description: payload.error,
		};
	}
	if (!payload?.user_id) {
		return {
			ok: false,
			title: 'Fout bij aanmaken leerling',
			description: 'Onbekende fout',
		};
	}
	return { ok: true, userId: payload.user_id };
}
