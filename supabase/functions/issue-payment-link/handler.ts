import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { sendTemplateEmail } from '../_shared/email/sendTemplateEmail.ts';
import {
	beginAuthenticatedPostWithUuidField,
	jsonResponse,
	missingSiteBaseUrlResponse,
	resolveSiteBaseUrl,
} from '../_shared/http/http.ts';
import {
	buildPaymentLinkEmailHtml,
	issueAgreementPaymentLink,
	loadAgreementCreatedPaymentMailVars,
	loadBillingRecipientForStudent,
} from '../_shared/payment-link/paymentLink.ts';
import {
	resolveIssuedLinkRecipientGate,
	resolveIssuePaymentRecipient,
} from '../_shared/payment-link/paymentLinkHelpers.ts';
import { fetchUserRole, requireAuthenticatedClients } from '../_shared/supabase.ts';
import { isAdminRole } from '../_shared/supabaseHelpers.ts';
import { resolveStripeCheckoutAgreementAccessError } from '../send-stripe-checkout-invite/sendStripeCheckoutInviteHelpers.ts';

type Body = {
	lesson_agreement_id?: string;
	recipient_email?: string;
	notify_teacher?: boolean;
	/** When false, issue a fresh `/pay` URL without mailing or recording an invite. Default: true. */
	send_mail?: boolean;
};
type Authorized = Extract<Awaited<ReturnType<typeof authorizeIssue>>, { ok: true }>;

function issueAgreementAccessRow(loaded: Awaited<ReturnType<typeof loadAgreementClassContext>>) {
	if (!loaded) return null;
	return {
		id: loaded.id,
		student_user_id: loaded.student_user_id,
		teacher_user_id: loaded.teacher_user_id,
		is_active: loaded.is_active,
		class_status: loaded.class_status,
	};
}

function shouldSendIssueMail(sendMail: boolean | undefined): boolean {
	return sendMail !== false;
}

async function authorizeIssue(authHeader: string, agreementId: string) {
	const auth = await requireAuthenticatedClients(authHeader);
	if (!auth.ok) return auth;
	const role = await fetchUserRole(auth.userClient, auth.user.id);
	const isAdmin = isAdminRole(role);
	const loaded = await loadAgreementClassContext(auth.admin, agreementId);
	const agreement = issueAgreementAccessRow(loaded);
	const access = resolveStripeCheckoutAgreementAccessError(agreement, loaded ? null : true, isAdmin, auth.user.id);
	if (!access.ok) return { ok: false as const, response: jsonResponse(access.status, { error: access.error }) };
	return { ok: true as const, auth, agreement: access.agreement, canOverrideRecipient: isAdmin };
}

async function sendPaymentLinkMail(
	req: Request,
	admin: SupabaseClient,
	agreementId: string,
	recipient: string,
	paymentCtaMarkdown: string,
): Promise<Response | null> {
	const vars = await loadAgreementCreatedPaymentMailVars(admin, agreementId, paymentCtaMarkdown);
	const mail = await sendTemplateEmail({
		event_key: 'agreement_created',
		to: recipient,
		vars,
		origin: req.headers.get('Origin'),
	});
	if (mail.ok) return null;
	return jsonResponse(mail.status ?? 502, { error: mail.error });
}

async function maybeNotifyAgreementTeacher(
	req: Request,
	admin: SupabaseClient,
	agreement: { id: string; teacher_user_id: string },
	notifyTeacher: boolean | undefined,
	paymentCtaMarkdown: string,
): Promise<boolean> {
	if (notifyTeacher !== true) return false;

	const { data: teacherProfile } = await admin
		.from('profiles')
		.select('email')
		.eq('user_id', agreement.teacher_user_id)
		.maybeSingle();
	const teacherEmail = teacherProfile?.email?.trim();
	if (!teacherEmail) return false;

	const vars = await loadAgreementCreatedPaymentMailVars(admin, agreement.id, paymentCtaMarkdown);
	const mail = await sendTemplateEmail({
		event_key: 'agreement_created_teacher',
		to: teacherEmail,
		vars,
		origin: req.headers.get('Origin'),
	});
	if (!mail.ok) {
		console.error('agreement_created_teacher mail', mail.error);
		return false;
	}
	return true;
}

async function recordIssuedInvite(authorized: Authorized, recipient: string): Promise<void> {
	await authorized.auth.admin.from('stripe_checkout_invitations').insert({
		lesson_agreement_id: authorized.agreement.id,
		recipient_email: recipient,
		sent_by: authorized.auth.user.id,
	});
}

function buildIssuedPayload(
	paymentUrl: string,
	paymentCtaMarkdown: string,
	recipient: string,
	teacherNotified: boolean,
) {
	return {
		payment_url: paymentUrl,
		payment_cta: paymentCtaMarkdown,
		recipient,
		sent: true,
		teacher_notified: teacherNotified,
	};
}

async function issuePaymentUrlOnly(req: Request, authorized: Authorized) {
	const siteUrl = resolveSiteBaseUrl(req);
	if (!siteUrl) return { ok: false as const, response: missingSiteBaseUrlResponse() };
	const { paymentUrl } = await issueAgreementPaymentLink(authorized.auth.admin, siteUrl, authorized.agreement.id);
	return {
		ok: true as const,
		payload: {
			payment_url: paymentUrl,
			sent: false,
			teacher_notified: false,
		},
	};
}

async function deliverIssuedMail(
	req: Request,
	authorized: Authorized,
	body: Pick<Body, 'recipient_email' | 'notify_teacher'>,
	paymentUrl: string,
) {
	const billing = await loadBillingRecipientForStudent(authorized.auth.admin, authorized.agreement.student_user_id);
	const gated = resolveIssuedLinkRecipientGate(
		resolveIssuePaymentRecipient(body.recipient_email, billing.recipient, authorized.canOverrideRecipient),
	);
	if (!gated.ok) {
		return { ok: false as const, response: jsonResponse(gated.status, { error: gated.error }) };
	}

	const paymentCtaMarkdown = buildPaymentLinkEmailHtml(paymentUrl);
	const mailErr = await sendPaymentLinkMail(
		req,
		authorized.auth.admin,
		authorized.agreement.id,
		gated.recipient,
		paymentCtaMarkdown,
	);
	if (mailErr) return { ok: false as const, response: mailErr };
	await recordIssuedInvite(authorized, gated.recipient);
	const teacherNotified = await maybeNotifyAgreementTeacher(
		req,
		authorized.auth.admin,
		authorized.agreement,
		body.notify_teacher,
		paymentCtaMarkdown,
	);
	return {
		ok: true as const,
		payload: buildIssuedPayload(paymentUrl, paymentCtaMarkdown, gated.recipient, teacherNotified),
	};
}

async function deliverIssuedLink(
	req: Request,
	authorized: Authorized,
	body: Pick<Body, 'recipient_email' | 'notify_teacher' | 'send_mail'>,
) {
	if (!shouldSendIssueMail(body.send_mail)) {
		return issuePaymentUrlOnly(req, authorized);
	}

	const siteUrl = resolveSiteBaseUrl(req);
	if (!siteUrl) return { ok: false as const, response: missingSiteBaseUrlResponse() };
	const { paymentUrl } = await issueAgreementPaymentLink(authorized.auth.admin, siteUrl, authorized.agreement.id);
	return deliverIssuedMail(req, authorized, body, paymentUrl);
}

export async function handleIssuePaymentLinkRequest(req: Request): Promise<Response> {
	const begun = await beginAuthenticatedPostWithUuidField<Body>(
		req,
		(body) => body.lesson_agreement_id,
		'lesson_agreement_id',
	);
	if (!begun.ok) return begun.response;
	const authorized = await authorizeIssue(begun.authHeader, begun.uuid);
	if (!authorized.ok) return authorized.response;
	const delivered = await deliverIssuedLink(req, authorized, begun.body);
	if (!delivered.ok) return delivered.response;
	return jsonResponse(200, delivered.payload);
}
