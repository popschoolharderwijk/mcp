import { deleteAgreementForAgreement } from '../_shared/billing/deleteAgreement.ts';
import { jsonResponse } from '../_shared/http/http.ts';
import { getSafeErrorMessage, getStripe } from '../_shared/stripe/stripe.ts';
import { authenticatePrivilegedPostRequest } from '../_shared/supabase.ts';
import { type DeleteAgreementBody, validateDeleteAgreementBody } from './validation.ts';

const CLIENT_DELETE_MARKERS = ['niet gevonden', 'Ongeldig', 'verplicht'] as const;

function isClientDeleteError(message: string): boolean {
	return CLIENT_DELETE_MARKERS.some((marker) => message.includes(marker));
}

function deleteAgreementErrorResponse(err: unknown): Response {
	console.error('delete-agreement error', err);
	const message = getSafeErrorMessage(err, 'Kon overeenkomst niet verwijderen');
	return jsonResponse(isClientDeleteError(message) ? 400 : 500, { error: message });
}

export async function handleDeleteAgreementRequest(req: Request): Promise<Response> {
	const auth = await authenticatePrivilegedPostRequest<DeleteAgreementBody>(req, validateDeleteAgreementBody);
	if (!auth.ok) return auth.response;

	try {
		const detail = await deleteAgreementForAgreement(auth.admin, getStripe(), auth.body.lesson_agreement_id);
		return jsonResponse(200, { ok: true, ...detail });
	} catch (err) {
		return deleteAgreementErrorResponse(err);
	}
}
