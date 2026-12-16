import type { SupabaseClient, User } from 'https://esm.sh/@supabase/supabase-js@2';
import { updateAgreementPeriodForAgreement } from '../_shared/billing/billing.ts';
import { AGREEMENT_INACTIVE_PERIOD_ERROR } from '../_shared/billing/updateAgreementPeriodHelpers.ts';
import { beginAuthenticatedPostRequest, jsonResponse } from '../_shared/http/http.ts';
import { getSafeErrorMessage, getStripe } from '../_shared/stripe/stripe.ts';
import { createSupabaseClients, requireAuthenticatedUser } from '../_shared/supabase.ts';
import { type CancelAgreementBody, validateCancelAgreementBody } from './validation.ts';

const CLIENT_CANCEL_MARKERS = [
	'insufficient_privileges',
	'already cancelled',
	'not found',
	'not active',
	'commitment_end',
	'Startdatum kan niet',
	'lopende Stripe-factureringsperiode',
	'Einddatum mag niet',
	'niet actief',
] as const;

function isClientCancelError(message: string): boolean {
	return CLIENT_CANCEL_MARKERS.some((marker) => message.includes(marker));
}

function cancelAgreementErrorResponse(err: unknown): Response {
	console.error('cancel-agreement error', err);
	const message = getSafeErrorMessage(err, 'Kon overeenkomst niet opzeggen');
	return jsonResponse(isClientCancelError(message) ? 400 : 500, { error: message });
}

type CancelRpcRow = {
	end_date: string;
	cancellation_effective_date: string;
	cancellation_requested_at: string;
};

type AgreementCancelSnapshot = {
	start_date: string;
	end_date: string | null;
	stripe_schedule_id: string | null;
	is_active: boolean;
	cancellation_requested_at: string | null;
	commitment_end: string | null;
	student_user_id: string;
};

function requireCancelRpcRow(data: unknown): CancelRpcRow {
	const row = (Array.isArray(data) ? data[0] : data) as CancelRpcRow | null;
	if (!row?.cancellation_effective_date) {
		throw new Error('Opzegging gaf geen effectieve datum terug');
	}
	return row;
}

async function cancelLessonAgreementRpc(userClient: SupabaseClient, lessonAgreementId: string): Promise<CancelRpcRow> {
	const { data, error } = await userClient.rpc('cancel_lesson_agreement', {
		p_agreement_id: lessonAgreementId,
	});
	if (error) throw new Error(error.message);
	return requireCancelRpcRow(data);
}

async function loadAgreementCancelSnapshot(
	admin: SupabaseClient,
	lessonAgreementId: string,
): Promise<AgreementCancelSnapshot | null> {
	const { data: agreement, error: loadError } = await admin
		.from('lesson_agreements')
		.select(
			'start_date, end_date, stripe_schedule_id, is_active, cancellation_requested_at, commitment_end, student_user_id',
		)
		.eq('id', lessonAgreementId)
		.maybeSingle();
	if (loadError) throw new Error(loadError.message);
	return agreement;
}

function assertAgreementCancellable(agreement: AgreementCancelSnapshot): void {
	if (agreement.cancellation_requested_at) {
		throw new Error('agreement already cancelled');
	}
	if (!agreement.is_active) {
		throw new Error(AGREEMENT_INACTIVE_PERIOD_ERROR);
	}
	if (!agreement.commitment_end) {
		throw new Error('commitment_end missing');
	}
}

async function rollbackCancelAgreement(
	admin: SupabaseClient,
	lessonAgreementId: string,
	previousEndDate: string | null,
): Promise<void> {
	const { error } = await admin
		.from('lesson_agreements')
		.update({
			end_date: previousEndDate,
			cancellation_requested_at: null,
			cancellation_effective_date: null,
		})
		.eq('id', lessonAgreementId);
	if (error) throw new Error(error.message);
}

async function syncStripeAfterCancel(
	admin: SupabaseClient,
	agreement: AgreementCancelSnapshot,
	lessonAgreementId: string,
	cancellationEffectiveDate: string,
): Promise<boolean> {
	if (!agreement.stripe_schedule_id) return false;
	const detail = await updateAgreementPeriodForAgreement(admin, getStripe(), {
		lessonAgreementId,
		startDate: agreement.start_date,
		endDate: cancellationEffectiveDate,
	});
	return detail.stripeUpdated;
}

async function callerMayCancelAgreement(
	userClient: SupabaseClient,
	user: User,
	agreement: AgreementCancelSnapshot | null,
): Promise<boolean> {
	const { data: privileged, error: privErr } = await userClient.rpc('is_privileged');
	if (!privErr && privileged === true) return true;
	return Boolean(agreement && agreement.student_user_id === user.id);
}

async function executeCancelForAgreement(
	admin: SupabaseClient,
	userClient: SupabaseClient,
	lessonAgreementId: string,
	agreement: AgreementCancelSnapshot | null,
): Promise<Response> {
	if (!agreement) throw new Error('agreement not found');
	assertAgreementCancellable(agreement);
	const previousEndDate = agreement.end_date;

	const row = await cancelLessonAgreementRpc(userClient, lessonAgreementId);

	try {
		const stripeUpdated = await syncStripeAfterCancel(
			admin,
			agreement,
			lessonAgreementId,
			row.cancellation_effective_date,
		);

		return jsonResponse(200, {
			ok: true,
			end_date: row.end_date,
			cancellation_effective_date: row.cancellation_effective_date,
			cancellation_requested_at: row.cancellation_requested_at,
			stripeUpdated,
		});
	} catch (stripeErr) {
		await rollbackCancelAgreement(admin, lessonAgreementId, previousEndDate);
		throw stripeErr;
	}
}

type CancelAgreementAuth =
	| { ok: false; response: Response }
	| {
			ok: true;
			admin: SupabaseClient;
			userClient: SupabaseClient;
			user: User;
			lessonAgreementId: string;
	  };

async function authenticateCancelAgreementRequest(req: Request): Promise<CancelAgreementAuth> {
	const begun = await beginAuthenticatedPostRequest<CancelAgreementBody>(req);
	if (!begun.ok) return { ok: false, response: begun.response };

	const validationError = validateCancelAgreementBody(begun.body);
	if (validationError) return { ok: false, response: validationError };

	const clients = createSupabaseClients(begun.authHeader);
	const authn = await requireAuthenticatedUser(clients.userClient);
	if (!authn.ok) return { ok: false, response: authn.response };

	return {
		ok: true,
		admin: clients.admin,
		userClient: clients.userClient,
		user: authn.user,
		lessonAgreementId: begun.body.lesson_agreement_id as string,
	};
}

type CancelAgreementAuthorization =
	{ ok: false; response: Response } | { ok: true; agreement: AgreementCancelSnapshot | null };

async function authorizeCancelAgreementRequest(
	auth: Extract<CancelAgreementAuth, { ok: true }>,
): Promise<CancelAgreementAuthorization> {
	const agreement = await loadAgreementCancelSnapshot(auth.admin, auth.lessonAgreementId);
	if (!(await callerMayCancelAgreement(auth.userClient, auth.user, agreement))) {
		return { ok: false, response: jsonResponse(403, { error: 'Onvoldoende rechten' }) };
	}
	return { ok: true, agreement };
}

export async function handleCancelAgreementRequest(req: Request): Promise<Response> {
	const auth = await authenticateCancelAgreementRequest(req);
	if (!auth.ok) return auth.response;

	const authz = await authorizeCancelAgreementRequest(auth);
	if (!authz.ok) return authz.response;

	try {
		return await executeCancelForAgreement(auth.admin, auth.userClient, auth.lessonAgreementId, authz.agreement);
	} catch (err) {
		return cancelAgreementErrorResponse(err);
	}
}
