import { requireRequiredUuidField } from '../_shared/http/http.ts';

export type DeleteAgreementBody = {
	lesson_agreement_id: string;
};

export function validateDeleteAgreementBody(body: unknown): Response | null {
	if (!body || typeof body !== 'object') {
		return requireRequiredUuidField(undefined, 'lesson_agreement_id');
	}
	return requireRequiredUuidField(
		(body as { lesson_agreement_id?: unknown }).lesson_agreement_id,
		'lesson_agreement_id',
	);
}
