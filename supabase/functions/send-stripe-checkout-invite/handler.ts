import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { jsonResponse, missingSiteBaseUrlResponse, resolveSiteBaseUrl } from '../_shared/http/http.ts';
import type { LessonAgreementPostContext } from '../_shared/http/httpServe.ts';
import { getSafeErrorMessage } from '../_shared/stripe/stripe.ts';
import { fetchUserRole, requireAuthenticatedClients } from '../_shared/supabase.ts';
import { isAdminRole } from '../_shared/supabaseHelpers.ts';
import {
	buildStripeCheckoutInviteRedirectUrl,
	buildStripeCheckoutInviteSuccessPayload,
	resolveStripeCheckoutAgreementAccessError,
	resolveStripeCheckoutInviteMissingEmailResponse,
	resolveStripeCheckoutInviteRecipient,
} from './sendStripeCheckoutInviteHelpers.ts';

type StripeCheckoutInviteContext =
	| { ok: false; response: Response }
	| {
			ok: true;
			admin: SupabaseClient;
			userId: string;
			agreement: { id: string; student_user_id: string; teacher_user_id: string; class_status: string };
			recipient: string;
			redirectTo: string;
	  };

type AuthenticatedClients = Extract<Awaited<ReturnType<typeof requireAuthenticatedClients>>, { ok: true }>;

function checkoutInviteAgreementMissing(loaded: Awaited<ReturnType<typeof loadAgreementClassContext>>): boolean {
	if (loaded) return false;
	return true;
}

function checkoutInviteAgreement(loaded: Awaited<ReturnType<typeof loadAgreementClassContext>>) {
	if (!loaded) return null;
	return {
		id: loaded.id,
		student_user_id: loaded.student_user_id,
		teacher_user_id: loaded.teacher_user_id,
		is_active: loaded.is_active,
		class_status: loaded.class_status,
	};
}

async function loadStripeCheckoutInviteAfterAuth(
	auth: AuthenticatedClients,
	ctx: LessonAgreementPostContext,
): Promise<StripeCheckoutInviteContext> {
	const role = await fetchUserRole(auth.userClient, auth.user.id);
	const loaded = await loadAgreementClassContext(auth.admin, ctx.lessonAgreementId);
	const agreement = checkoutInviteAgreement(loaded);
	const access = resolveStripeCheckoutAgreementAccessError(
		agreement,
		checkoutInviteAgreementMissing(loaded),
		isAdminRole(role),
		auth.user.id,
	);
	if (!access.ok) {
		return { ok: false, response: jsonResponse(access.status, { error: access.error }) };
	}

	const recipientResult = await resolveStripeCheckoutInviteRecipientEmail(
		auth.admin,
		access.agreement.student_user_id,
	);
	if (!recipientResult.ok) return recipientResult;

	const siteUrl = resolveSiteBaseUrl(ctx.req);
	if (!siteUrl) return { ok: false, response: missingSiteBaseUrlResponse() };

	return {
		ok: true,
		admin: auth.admin,
		userId: auth.user.id,
		agreement: access.agreement,
		recipient: recipientResult.recipient,
		redirectTo: buildStripeCheckoutInviteRedirectUrl(siteUrl, access.agreement.id),
	};
}

async function prepareStripeCheckoutInvite(ctx: LessonAgreementPostContext): Promise<StripeCheckoutInviteContext> {
	const auth = await requireAuthenticatedClients(ctx.authHeader);
	if (!auth.ok) return { ok: false, response: auth.response };
	return loadStripeCheckoutInviteAfterAuth(auth, ctx);
}

async function resolveStripeCheckoutInviteRecipientEmail(
	admin: SupabaseClient,
	studentUserId: string,
): Promise<{ ok: false; response: Response } | { ok: true; recipient: string }> {
	const { data: profile } = await admin.from('profiles').select('email').eq('user_id', studentUserId).maybeSingle();
	const recipient = resolveStripeCheckoutInviteRecipient(profile?.email);
	if (!recipient) {
		const missingEmail = resolveStripeCheckoutInviteMissingEmailResponse();
		return { ok: false, response: jsonResponse(missingEmail.status, { error: missingEmail.error }) };
	}
	return { ok: true, recipient };
}

async function sendStripeCheckoutInviteMagicLink(
	prepared: Extract<StripeCheckoutInviteContext, { ok: true }>,
): Promise<Response> {
	const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
	const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
	const otpClient = createClient(supabaseUrl, anonKey, {
		auth: { autoRefreshToken: false, persistSession: false },
	});
	const { error: otpErr } = await otpClient.auth.signInWithOtp({
		email: prepared.recipient,
		options: {
			emailRedirectTo: prepared.redirectTo,
			shouldCreateUser: false,
		},
	});
	if (otpErr) {
		console.error('signInWithOtp error', otpErr);
		return jsonResponse(502, { error: getSafeErrorMessage(otpErr) });
	}

	await prepared.admin.from('stripe_checkout_invitations').insert({
		lesson_agreement_id: prepared.agreement.id,
		recipient_email: prepared.recipient,
		sent_by: prepared.userId,
	});

	return jsonResponse(200, buildStripeCheckoutInviteSuccessPayload(prepared.recipient));
}

export async function handleSendStripeCheckoutInvite(ctx: LessonAgreementPostContext): Promise<Response> {
	const prepared = await prepareStripeCheckoutInvite(ctx);
	if (!prepared.ok) return prepared.response;
	return sendStripeCheckoutInviteMagicLink(prepared);
}
