import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { jsonResponse } from '../_shared/http/http.ts';
import { ensurePortalConfiguration } from '../_shared/stripe/portalConfiguration.ts';
import { getSafeErrorMessage, getStripe } from '../_shared/stripe/stripe.ts';
import { authorizeCustomerPortalAccess, beginCustomerPortalPost } from './beginCustomerPortal.ts';
import {
	buildCustomerPortalSuccessPayload,
	type CustomerPortalBody,
	resolveCustomerPortalSessionSetup,
} from './validationHelpers.ts';

async function createCustomerPortalSession(
	admin: SupabaseClient,
	targetUserId: string,
	body: CustomerPortalBody,
	origin: string,
): Promise<Response> {
	const { data: customerRow } = await admin
		.from('stripe_customers')
		.select('stripe_customer_id')
		.eq('user_id', targetUserId)
		.maybeSingle();
	const setup = resolveCustomerPortalSessionSetup(customerRow?.stripe_customer_id, origin, body.return_url);
	if (!setup.ok) return setup.response;

	try {
		const stripe = getStripe();
		const configuration = await ensurePortalConfiguration(admin, stripe);
		const session = await stripe.billingPortal.sessions.create({
			customer: setup.stripeCustomerId,
			return_url: setup.returnUrl,
			configuration,
		});
		return jsonResponse(200, buildCustomerPortalSuccessPayload(session.url));
	} catch (err) {
		console.error('portal error', err);
		return jsonResponse(500, { error: getSafeErrorMessage(err, 'Kon klantportaal niet openen') });
	}
}

export async function handleCreateCustomerPortalRequest(req: Request): Promise<Response> {
	const begun = await beginCustomerPortalPost(req);
	if (!begun.ok) return begun.response;

	const authorized = await authorizeCustomerPortalAccess(begun.authHeader, begun.body);
	if (!authorized.ok) return authorized.response;

	return createCustomerPortalSession(authorized.admin, authorized.targetUserId, begun.body, begun.origin);
}
