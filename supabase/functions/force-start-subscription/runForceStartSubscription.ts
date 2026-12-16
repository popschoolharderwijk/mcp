import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type { ForceStartAgreementMeta } from '../_shared/billing/forceStartSubscriptionCore.ts';
import { jsonResponse } from '../_shared/http/http.ts';
import { getSafeErrorMessage } from '../_shared/stripe/stripe.ts';
import { executeForceStartSubscription } from './executeForceStartSubscription.ts';

export async function runForceStartSubscription(
	admin: SupabaseClient,
	agreement: ForceStartAgreementMeta,
	scheduleId: string,
): Promise<Response> {
	try {
		const result = await executeForceStartSubscription(admin, agreement, scheduleId);
		if (!result.ok) return jsonResponse(result.status, { error: result.error });
		return jsonResponse(200, result.payload);
	} catch (err) {
		console.error('force-start-subscription error', err);
		return jsonResponse(500, { error: getSafeErrorMessage(err, 'Kon abonnement niet forceren') });
	}
}
