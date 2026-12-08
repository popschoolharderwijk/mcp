import { jsonResponse } from '../_shared/http.ts';

export type UpdateAgreementPeriodBody = {
	lesson_agreement_id?: string;
	start_date?: string;
	end_date?: string;
};

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.trim().length > 0;
}

export function validateUpdateAgreementPeriodBody(body: UpdateAgreementPeriodBody): Response | null {
	if (!isNonEmptyString(body.lesson_agreement_id)) {
		return jsonResponse(400, { error: 'lesson_agreement_id is verplicht' });
	}
	if (!isNonEmptyString(body.start_date)) {
		return jsonResponse(400, { error: 'start_date is verplicht' });
	}
	if (!isNonEmptyString(body.end_date)) {
		return jsonResponse(400, { error: 'end_date is verplicht' });
	}
	return null;
}
