// Public: request a new payment-link mail (rate-limited). Always returns the same message.

import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { sendTemplateEmail } from '../_shared/email/sendTemplateEmail.ts';
import { jsonResponse, resolveSiteBaseUrl, UUID_RE } from '../_shared/http/http.ts';
import {
	buildPaymentLinkEmailHtml,
	buildPaymentLinkRequestResponse,
	countRecentPaymentLinkRequests,
	hasPaidOneOffPayment,
	isPaymentLinkRequestAllowedAddress,
	isPaymentLinkRequestRateLimited,
	issueAgreementPaymentLink,
	isValidEmailInput,
	loadAgreementCreatedPaymentMailVars,
	loadBillingRecipientForStudent,
	paymentLinkRequestWindowStart,
} from '../_shared/payment-link/paymentLink.ts';
import { beginPublicJsonPost } from '../_shared/payment-link/paymentLinkHttpHelpers.ts';
import { createPaymentLinkAdminClient } from '../_shared/payment-link/paymentLinkServiceClient.ts';

type Body = { lesson_agreement_id?: string; email?: string };

async function sendRequestedLink(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	req: Request,
	agreementId: string,
	recipient: string,
	siteUrl: string,
): Promise<void> {
	const { paymentUrl } = await issueAgreementPaymentLink(admin, siteUrl, agreementId);
	const paymentCtaMarkdown = buildPaymentLinkEmailHtml(paymentUrl);
	const vars = await loadAgreementCreatedPaymentMailVars(admin, agreementId, paymentCtaMarkdown);
	const mail = await sendTemplateEmail({
		event_key: 'agreement_created',
		to: recipient,
		vars,
		origin: req.headers.get('Origin'),
	});
	if (!mail.ok) return;
	await admin.from('stripe_checkout_invitations').insert({
		lesson_agreement_id: agreementId,
		recipient_email: recipient,
		sent_by: null,
	});
}

async function canSendRequestedLink(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
	email: string,
	studentUserId: string,
): Promise<boolean> {
	const billing = await loadBillingRecipientForStudent(admin, studentUserId);
	if (
		!isPaymentLinkRequestAllowedAddress(email.trim(), {
			parentEmail: billing.parentEmail,
			accountEmail: billing.accountEmail,
		})
	) {
		return false;
	}
	const recent = await countRecentPaymentLinkRequests(admin, agreementId, paymentLinkRequestWindowStart());
	return !isPaymentLinkRequestRateLimited(recent) && Boolean(billing.recipient);
}

function isAgreementOpenForPaymentLink(
	agreement: {
		is_active: boolean;
		stripe_schedule_id: string | null;
		student_user_id: string;
		class_status: string;
		payment_mode: 'subscription' | 'one_off';
		alreadyPaid: boolean;
	} | null,
): agreement is {
	is_active: boolean;
	stripe_schedule_id: string | null;
	student_user_id: string;
	class_status: string;
	payment_mode: 'subscription' | 'one_off';
	alreadyPaid: boolean;
} {
	if (!agreement) return false;
	if (!agreementIsBillableNow(agreement)) return false;
	return agreementPaymentStillOpen(agreement);
}

function agreementIsBillableNow(agreement: { is_active: boolean; class_status: string }): boolean {
	if (!agreement.is_active) return false;
	return agreement.class_status === 'active';
}

function agreementPaymentStillOpen(agreement: {
	payment_mode: 'subscription' | 'one_off';
	alreadyPaid: boolean;
	stripe_schedule_id: string | null;
}): boolean {
	if (agreement.payment_mode === 'one_off') return !agreement.alreadyPaid;
	return !agreement.stripe_schedule_id;
}

async function sendIfBillingRecipient(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	req: Request,
	agreementId: string,
	studentUserId: string,
	siteUrl: string,
): Promise<void> {
	const billing = await loadBillingRecipientForStudent(admin, studentUserId);
	if (!billing.recipient) return;
	await sendRequestedLink(admin, req, agreementId, billing.recipient, siteUrl);
}

async function paymentLinkAgreementState(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
	loaded: Awaited<ReturnType<typeof loadAgreementClassContext>>,
) {
	if (!loaded) return null;
	return {
		is_active: loaded.is_active,
		stripe_schedule_id: loaded.stripe_schedule_id,
		student_user_id: loaded.student_user_id,
		class_status: loaded.class_status,
		payment_mode: loaded.payment_mode,
		alreadyPaid: await oneOffAlreadyPaid(admin, agreementId, loaded.payment_mode),
	};
}

async function oneOffAlreadyPaid(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
	paymentMode: 'subscription' | 'one_off',
): Promise<boolean> {
	if (paymentMode !== 'one_off') return false;
	return hasPaidOneOffPayment(admin, agreementId);
}

async function maybeSendRequestedPaymentLink(req: Request, agreementId: string, email: string): Promise<void> {
	const admin = createPaymentLinkAdminClient();
	const loaded = await loadAgreementClassContext(admin, agreementId);
	const agreement = await paymentLinkAgreementState(admin, agreementId, loaded);
	if (!isAgreementOpenForPaymentLink(agreement)) return;
	if (!(await canSendRequestedLink(admin, agreementId, email, agreement.student_user_id))) return;
	// Rate-limit rows are only written when a payment URL can be built.
	const siteUrl = resolveSiteBaseUrl(req);
	if (!siteUrl) return;
	await admin.from('payment_link_requests').insert({ lesson_agreement_id: agreementId });
	await sendIfBillingRecipient(admin, req, agreementId, agreement.student_user_id, siteUrl);
}

function hasValidRequestBody(body: Body): body is { lesson_agreement_id: string; email: string } {
	return Boolean(body.lesson_agreement_id && UUID_RE.test(body.lesson_agreement_id) && isValidEmailInput(body.email));
}

Deno.serve(async (req) => {
	const begun = await beginPublicJsonPost<Body>(req);
	if (!begun.ok) return begun.response;
	const generic = buildPaymentLinkRequestResponse();
	if (hasValidRequestBody(begun.body)) {
		await maybeSendRequestedPaymentLink(req, begun.body.lesson_agreement_id, begun.body.email);
	}
	return jsonResponse(200, generic);
});
