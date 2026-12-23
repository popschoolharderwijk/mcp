import { jsonResponse, UUID_RE } from '../_shared/http/http.ts';
import { getRequiredProfileNamesError } from '../_shared/users/createUserValidation.ts';
import type { Body } from './types.ts';

function invalidUuid(value: string | null | undefined, error: string, required: boolean): Response | null {
	if (!value) return required ? jsonResponse(400, { error }) : null;
	if (!UUID_RE.test(value)) return jsonResponse(400, { error });
	return null;
}

export function validateScheduleBody(body: Body): Response | null {
	const checks = [
		invalidUuid(body.teacher_user_id, 'Ongeldige docent', true),
		!body.scheduled_date || !/^\d{4}-\d{2}-\d{2}$/.test(body.scheduled_date)
			? jsonResponse(400, { error: 'Ongeldige datum' })
			: null,
		!body.scheduled_start_time || !/^\d{2}:\d{2}(:\d{2})?$/.test(body.scheduled_start_time)
			? jsonResponse(400, { error: 'Ongeldige tijd' })
			: null,
		!Number.isInteger(body.duration_minutes) || body.duration_minutes <= 0
			? jsonResponse(400, { error: 'Ongeldige duur' })
			: null,
		invalidUuid(body.signup_request_id, 'Ongeldig request id', false),
		invalidUuid(body.lesson_type_id, 'Ongeldig lestype', false),
		invalidUuid(body.lesson_form_id, 'Ongeldige lesvorm', false),
		invalidUuid(body.lesson_form_option_id, 'Ongeldige optie', false),
		invalidUuid(body.scheduled_class_id, 'Ongeldige klas', false),
	];
	return checks.find((check) => check != null) ?? null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateStudentData(
	studentEmail: string | null,
	lessonTypeId: string | null,
	studentFirstName: string | null,
	studentLastName: string | null,
): Response | null {
	if (!studentEmail || !EMAIL_RE.test(studentEmail)) {
		return jsonResponse(400, { error: 'Ongeldig e-mailadres' });
	}
	if (!lessonTypeId) {
		return jsonResponse(400, { error: 'Lestype is verplicht' });
	}
	const namesError = getRequiredProfileNamesError(studentFirstName, studentLastName);
	if (namesError) return jsonResponse(400, { error: namesError });
	return null;
}

export function computeEndTime(startTime: string, durationMinutes: number): string {
	const [hh, mm] = startTime.split(':').map(Number);
	const startTotal = hh * 60 + mm;
	const endTotal = startTotal + durationMinutes;
	return `${String(Math.floor(endTotal / 60)).padStart(2, '0')}:${String(endTotal % 60).padStart(2, '0')}`;
}
