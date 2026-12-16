import { updateAgreementPeriodForAgreement } from '../_shared/billing/billing.ts';
import { jsonResponse } from '../_shared/http/http.ts';
import { getSafeErrorMessage, getStripe } from '../_shared/stripe/stripe.ts';
import { authenticatePrivilegedPostRequest } from '../_shared/supabase.ts';
import { type UpdateAgreementPeriodBody, validateUpdateAgreementPeriodBody } from './validation.ts';

const CLIENT_PERIOD_UPDATE_MARKERS = [
	'Startdatum kan niet',
	'lopende Stripe-factureringsperiode',
	'Ongeldige periode',
	'niet actief',
	'niet gevonden',
	'Geen lesperiode',
	'Geen betaalmaanden',
	'Schedule is',
	'Einddatum mag niet',
	'commitment_end',
] as const;

function isClientPeriodUpdateError(message: string): boolean {
	return CLIENT_PERIOD_UPDATE_MARKERS.some((marker) => message.includes(marker));
}

function periodUpdateErrorResponse(err: unknown): Response {
	console.error('update-agreement-period error', err);
	const message = getSafeErrorMessage(err, 'Kon periode niet bijwerken');
	return jsonResponse(isClientPeriodUpdateError(message) ? 400 : 500, { error: message });
}

export async function handleUpdateAgreementPeriodRequest(req: Request): Promise<Response> {
	const auth = await authenticatePrivilegedPostRequest<UpdateAgreementPeriodBody>(
		req,
		validateUpdateAgreementPeriodBody,
	);
	if (!auth.ok) return auth.response;

	try {
		const detail = await updateAgreementPeriodForAgreement(auth.admin, getStripe(), {
			lessonAgreementId: auth.body.lesson_agreement_id as string,
			startDate: auth.body.start_date as string,
			endDate: auth.body.end_date ?? null,
		});
		return jsonResponse(200, { ok: true, ...detail });
	} catch (err) {
		return periodUpdateErrorResponse(err);
	}
}
