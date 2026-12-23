import { corsHeaders } from '../_shared/http/cors.ts';
import { UUID_RE } from '../_shared/http/http.ts';

export function bad(message: string, status = 400): Response {
	return new Response(JSON.stringify({ error: message }), {
		status,
		headers: { ...corsHeaders, 'Content-Type': 'application/json' },
	});
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DB_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True when value is a real calendar YYYY-MM-DD on or before today. */
function isValidSignupDateOfBirth(value: string): boolean {
	if (!DB_DATE_RE.test(value)) return false;
	const year = Number(value.slice(0, 4));
	const month = Number(value.slice(5, 7));
	const day = Number(value.slice(8, 10));
	const date = new Date(year, month - 1, day);
	if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
		return false;
	}
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	return date <= today;
}

export function validateBasicFields(body: {
	lesson_type_id?: string;
	lesson_form_id?: string;
	lesson_form_option_id?: string | null;
	scheduled_class_id?: string | null;
	first_name?: string;
	last_name?: string;
	email?: string;
	date_of_birth?: string | null;
}): Response | null {
	if (!body.lesson_type_id || !UUID_RE.test(body.lesson_type_id)) return bad('Ongeldig lestype');
	if (!body.lesson_form_id || !UUID_RE.test(body.lesson_form_id)) return bad('Ongeldige lesvorm');
	if (body.lesson_form_option_id && !UUID_RE.test(body.lesson_form_option_id)) return bad('Ongeldige optie');
	if (body.scheduled_class_id && !UUID_RE.test(body.scheduled_class_id)) return bad('Ongeldige klas');
	if (!body.first_name?.trim() || !body.last_name?.trim()) return bad('Naam is verplicht');
	if (!body.email || !EMAIL_RE.test(body.email)) return bad('Ongeldig e-mailadres');
	const dateOfBirth = body.date_of_birth?.trim() ?? '';
	if (!dateOfBirth) return bad('Geboortedatum is verplicht');
	if (!isValidSignupDateOfBirth(dateOfBirth)) return bad('Ongeldige geboortedatum');
	return null;
}
