import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { jsonResponse } from '../_shared/http/http.ts';
import { resolveAgreementPreProfileFailure, resolveAgreementProfileFailure } from './loadAgreementContextHelpers.ts';
import type { AgreementRow, ProfileRow } from './types.ts';

export async function loadAgreementContext(
	userClient: SupabaseClient,
	admin: SupabaseClient,
	lessonAgreementId: string,
): Promise<
	| { ok: true; agreement: AgreementRow; profile: ProfileRow; billingUserId: string }
	| { ok: false; response: Response }
> {
	const loaded = await loadAgreementClassContext(admin, lessonAgreementId);
	const { data: visible } = await userClient
		.from('lesson_agreements')
		.select('id, student_user_id, is_active')
		.eq('id', lessonAgreementId)
		.maybeSingle();

	const agreement = agreementRowFromClassContext(loaded);
	const preProfileFailure = resolveAgreementPreProfileFailure(
		visibleAgreementOrNull(visible, agreement),
		visibleAgreementMissingReason(visible),
	);
	if (preProfileFailure)
		return { ok: false, response: jsonResponse(preProfileFailure.status, { error: preProfileFailure.error }) };

	const activeAgreement = activeAgreementForPayment(agreement);
	if (!activeAgreement) {
		return { ok: false, response: jsonResponse(409, { error: 'Betaling is pas mogelijk als de klas actief is' }) };
	}

	const billingUserId = activeAgreement.student_user_id;
	const { data: profile } = await admin
		.from('profiles')
		.select('email, first_name, last_name')
		.eq('user_id', billingUserId)
		.maybeSingle();

	const profileFailure = resolveAgreementProfileFailure(profile as ProfileRow | null);
	if (profileFailure)
		return { ok: false, response: jsonResponse(profileFailure.status, { error: profileFailure.error }) };

	return { ok: true, agreement: activeAgreement, profile: profile as ProfileRow, billingUserId };
}

function activeAgreementForPayment(agreement: AgreementRow | null): AgreementRow | null {
	if (!agreement) return null;
	if (agreement.class_status !== 'active') return null;
	return agreement;
}

function agreementRowFromClassContext(
	loaded: Awaited<ReturnType<typeof loadAgreementClassContext>>,
): AgreementRow | null {
	if (!loaded) return null;
	return {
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
}

function visibleAgreementOrNull(visible: { id: string } | null, agreement: AgreementRow | null): AgreementRow | null {
	if (!visible) return null;
	return agreement;
}

function visibleAgreementMissingReason(visible: { id: string } | null): 'missing' | undefined {
	if (visible) return undefined;
	return 'missing';
}
