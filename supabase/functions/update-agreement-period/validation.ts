import { jsonResponse, requireRequiredUuidField } from '../_shared/http/http.ts';

export type UpdateAgreementPeriodBody = {
	lesson_agreement_id?: string;
	start_date?: string;
	end_date?: string | null;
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

export function validateUpdateAgreementPeriodBody(body: unknown): Response | null {
	if (!body || typeof body !== 'object') {
		return requireRequiredUuidField(undefined, 'lesson_agreement_id');
	}
	const fields = body as UpdateAgreementPeriodBody;
	const invalidAgreementId = requireRequiredUuidField(fields.lesson_agreement_id, 'lesson_agreement_id');
	if (invalidAgreementId) return invalidAgreementId;
	if (!isNonEmptyString(fields.start_date)) {
		return jsonResponse(400, { error: 'start_date is verplicht' });
	}
	if (!isValidIsoDate(fields.start_date)) {
		return jsonResponse(400, { error: 'Ongeldige start_date' });
	}
	if (fields.end_date === null || fields.end_date === undefined) {
		return null;
	}
	if (!isNonEmptyString(fields.end_date)) {
		return jsonResponse(400, { error: 'Ongeldige end_date' });
	}
	if (!isValidIsoDate(fields.end_date)) {
		return jsonResponse(400, { error: 'Ongeldige end_date' });
	}
	return null;
}
