import { requireRequiredUuidField } from '../_shared/http/http.ts';

export type CancelAgreementBody = {
	lesson_agreement_id?: string;
};

export function validateCancelAgreementBody(body: unknown): Response | null {
	if (!body || typeof body !== 'object') {
		return requireRequiredUuidField(undefined, 'lesson_agreement_id');
	}
	const fields = body as CancelAgreementBody;
	return requireRequiredUuidField(fields.lesson_agreement_id, 'lesson_agreement_id');
}
