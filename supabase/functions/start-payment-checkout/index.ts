// Public (token): start Stripe Checkout setup for a payment link.
// Fulfillment (schedule + catch-up) is webhook-only; /pay polls payment-link-info after return.

import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { jsonResponse, missingSiteBaseUrlResponse, resolveSiteBaseUrl } from '../_shared/http/http.ts';
import { buildPaymentLinkUrl, verifyAgreementPaymentLink } from '../_shared/payment-link/paymentLink.ts';
import { beginPublicPaymentLinkTokenRequest } from '../_shared/payment-link/paymentLinkHttpHelpers.ts';
import { createPaymentLinkAdminClient } from '../_shared/payment-link/paymentLinkServiceClient.ts';
import { getSafeErrorMessage, getStripe } from '../_shared/stripe/stripe.ts';
import { ensureStripeCustomer, handleCheckoutMode } from '../create-subscription-checkout/checkoutFlows.ts';
import type { AgreementRow, ProfileRow } from '../create-subscription-checkout/types.ts';

type LoadedCheckout =
	| { ok: false; response: Response }
	| {
			ok: true;
			admin: ReturnType<typeof createPaymentLinkAdminClient>;
			agreement: AgreementRow;
			profile: ProfileRow;
	  };

async function verifyCheckoutToken(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
	token: string,
): Promise<LoadedCheckout | null> {
	if (await verifyAgreementPaymentLink(admin, agreementId, token)) return null;
	return { ok: false, response: jsonResponse(403, { error: 'Ongeldige betaallink' }) };
}

async function loadActiveAgreementRow(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
): Promise<{ ok: false; response: Response } | { ok: true; agreement: AgreementRow }> {
	const loaded = await loadAgreementClassContext(admin, agreementId);
	if (!loaded?.is_active) {
		return { ok: false, response: jsonResponse(409, { error: 'Overeenkomst is niet actief' }) };
	}
	if (loaded.class_status !== 'active') {
		return { ok: false, response: jsonResponse(409, { error: 'Betaling is pas mogelijk als de klas actief is' }) };
	}
	const agreement: AgreementRow = {
		id: loaded.id,
		student_user_id: loaded.student_user_id,
		is_active: loaded.is_active,
		payment_mode: loaded.payment_mode,
		class_status: loaded.class_status,
		price_youth_cents: loaded.price_youth_cents,
		price_adult_cents: loaded.price_adult_cents,
		start_date: loaded.start_date,
		lesson_type_id: loaded.lesson_type_id,
	};
	return { ok: true, agreement };
}

async function loadCheckoutProfile(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	studentUserId: string,
): Promise<{ ok: false; response: Response } | { ok: true; profile: ProfileRow }> {
	const { data: profile } = await admin
		.from('profiles')
		.select('email, first_name, last_name')
		.eq('user_id', studentUserId)
		.maybeSingle();
	if (!profile) {
		return { ok: false, response: jsonResponse(422, { error: 'Geen e-mailadres bekend voor leerling' }) };
	}
	if (!profile.email) {
		return { ok: false, response: jsonResponse(422, { error: 'Geen e-mailadres bekend voor leerling' }) };
	}
	return { ok: true, profile: profile as ProfileRow };
}

async function loadAgreementForCheckout(agreementId: string, token: string): Promise<LoadedCheckout> {
	const admin = createPaymentLinkAdminClient();
	const tokenFail = await verifyCheckoutToken(admin, agreementId, token);
	if (tokenFail) return tokenFail;
	const agreementResult = await loadActiveAgreementRow(admin, agreementId);
	if (!agreementResult.ok) return agreementResult;
	const profileResult = await loadCheckoutProfile(admin, agreementResult.agreement.student_user_id);
	if (!profileResult.ok) return profileResult;
	return { ok: true, admin, agreement: agreementResult.agreement, profile: profileResult.profile };
}

async function startCheckoutSession(
	req: Request,
	loaded: Extract<LoadedCheckout, { ok: true }>,
	agreementId: string,
	token: string,
): Promise<Response> {
	const stripe = getStripe();
	const customerId = await ensureStripeCustomer(
		loaded.admin,
		stripe,
		loaded.agreement.student_user_id,
		loaded.profile,
	);
	const siteUrl = resolveSiteBaseUrl(req);
	if (!siteUrl) return missingSiteBaseUrlResponse();
	const payUrl = buildPaymentLinkUrl(siteUrl, agreementId, token);
	return handleCheckoutMode(loaded.admin, stripe, req, loaded.agreement, customerId, {
		success_url: `${payUrl}&session_id={CHECKOUT_SESSION_ID}`,
		cancel_url: payUrl,
	});
}

Deno.serve(async (req) => {
	const begun = await beginPublicPaymentLinkTokenRequest(req);
	if (!begun.ok) return begun.response;
	try {
		const loaded = await loadAgreementForCheckout(begun.agreementId, begun.token);
		if (!loaded.ok) return loaded.response;
		return await startCheckoutSession(req, loaded, begun.agreementId, begun.token);
	} catch (err) {
		console.error('start-payment-checkout', err);
		return jsonResponse(500, { error: getSafeErrorMessage(err, 'Kon betaalflow niet starten') });
	}
});
