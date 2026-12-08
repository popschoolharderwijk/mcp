import { jsonResponse, UUID_RE } from '../_shared/http.ts';

export type UpdateAgreementPeriodBody = {
	lesson_agreement_id?: string;
	start_date?: string;
	end_date?: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.trim().length > 0;
}

function isValidIsoDate(value: string): boolean {
	if (!DATE_RE.test(value)) return false;
	const parsed = new Date(`${value}T12:00:00Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateUpdateAgreementPeriodBody(body: UpdateAgreementPeriodBody): Response | null {
	if (!isNonEmptyString(body.lesson_agreement_id)) {
		return jsonResponse(400, { error: 'lesson_agreement_id is verplicht' });
	}
	if (!UUID_RE.test(body.lesson_agreement_id)) {
		return jsonResponse(400, { error: 'Ongeldig lesson_agreement_id' });
	}
	if (!isNonEmptyString(body.start_date)) {
		return jsonResponse(400, { error: 'start_date is verplicht' });
	}
	if (!isValidIsoDate(body.start_date)) {
		return jsonResponse(400, { error: 'Ongeldige start_date' });
	}
	if (!isNonEmptyString(body.end_date)) {
		return jsonResponse(400, { error: 'end_date is verplicht' });
	}
	if (!isValidIsoDate(body.end_date)) {
		return jsonResponse(400, { error: 'Ongeldige end_date' });
	}
	return null;
}
