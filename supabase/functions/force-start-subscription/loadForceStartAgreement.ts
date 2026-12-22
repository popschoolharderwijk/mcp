import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type { ForceStartAgreementMeta } from '../_shared/billing/forceStartSubscriptionCore.ts';
import { resolveForceStartAgreementGate } from '../_shared/billing/forceStartSubscriptionHandlerHelpers.ts';
import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { jsonResponse } from '../_shared/http/http.ts';

export async function loadForceStartAgreement(
	admin: SupabaseClient,
	lessonAgreementId: string,
): Promise<{ ok: true; scheduleId: string; agreement: ForceStartAgreementMeta } | { ok: false; response: Response }> {
	const loaded = await loadAgreementClassContext(admin, lessonAgreementId);
	const agreement = loaded
		? {
				id: loaded.id,
				stripe_schedule_id: loaded.stripe_schedule_id,
				lesson_type_id: loaded.lesson_type_id,
				frequency: loaded.frequency,
				duration_minutes: loaded.duration_minutes,
			}
		: null;

	const gateError = resolveForceStartAgreementGate(agreement, loaded ? undefined : 'missing');
	if (gateError) return { ok: false, response: jsonResponse(gateError.status, { error: gateError.error }) };

	const row = agreement as NonNullable<typeof agreement>;
	return {
		ok: true,
		scheduleId: row.stripe_schedule_id as string,
		agreement: {
			id: row.id,
			lesson_type_id: row.lesson_type_id,
			frequency: row.frequency as ForceStartAgreementMeta['frequency'],
			duration_minutes: row.duration_minutes,
		},
	};
}
