/** DB IO for fixed payment links. Pure token math lives in paymentLinkHelpers.ts. */

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { UNKNOWN_ROOM_LABEL } from '../../../../src/lib/email/sendAgreementCreatedMailsHelpers.ts';
import { pickAgeTariffForBillingMonth } from '../billing/billingHelpers.ts';
import { loadAgreementClassContext } from '../classes/loadAgreementClassContext.ts';
import { loadScheduledClassRoomLabel } from '../email/mailRoomLabel.ts';
import {
	buildAgreementCreatedPaymentMailVars,
	buildBillingRecipientBundle,
	buildPaymentLinkUrl,
	generatePaymentLinkToken,
	hashPaymentLinkToken,
	paymentLinkTokenMatches,
} from './paymentLinkHelpers.ts';

export {
	buildPaymentLinkEmailHtml,
	buildPaymentLinkRequestResponse,
	buildPaymentLinkUrl,
	isPaymentLinkRequestAllowedAddress,
	isPaymentLinkRequestRateLimited,
	isValidEmailInput,
} from './paymentLinkHelpers.ts';

/** Creates a new token (rotates any previous). Plaintext is only available at issue time. */
export async function issueAgreementPaymentLink(
	admin: SupabaseClient,
	siteUrl: string,
	lessonAgreementId: string,
): Promise<{ token: string; paymentUrl: string }> {
	const token = generatePaymentLinkToken();
	const tokenHash = await hashPaymentLinkToken(token);
	await admin.from('agreement_payment_links').upsert({
		lesson_agreement_id: lessonAgreementId,
		token_hash: tokenHash,
		rotated_at: new Date().toISOString(),
	});
	return { token, paymentUrl: buildPaymentLinkUrl(siteUrl, lessonAgreementId, token) };
}

export async function verifyAgreementPaymentLink(
	admin: SupabaseClient,
	lessonAgreementId: string,
	token: string,
): Promise<boolean> {
	const { data } = await admin
		.from('agreement_payment_links')
		.select('token_hash')
		.eq('lesson_agreement_id', lessonAgreementId)
		.maybeSingle();
	return paymentLinkTokenMatches(token, data?.token_hash);
}

export async function loadBillingRecipientForStudent(
	admin: SupabaseClient,
	studentUserId: string,
): Promise<{ recipient: string | null; parentEmail: string | null; accountEmail: string | null }> {
	const [{ data: profile }, { data: student }] = await Promise.all([
		admin.from('profiles').select('email').eq('user_id', studentUserId).maybeSingle(),
		admin.from('students').select('parent_email').eq('user_id', studentUserId).maybeSingle(),
	]);
	return buildBillingRecipientBundle(student?.parent_email, profile?.email);
}

function pickAgreementMailPriceCents(
	agreement: { price_youth_cents: number; price_adult_cents: number; start_date: string },
	dateOfBirth: string | null | undefined,
): number {
	const tariff = pickAgeTariffForBillingMonth(dateOfBirth, `${agreement.start_date.slice(0, 7)}-01`);
	return tariff === 'youth' ? agreement.price_youth_cents : agreement.price_adult_cents;
}

/** Loads agreement + names for `agreement_created` payment-link mails. */
export async function loadAgreementCreatedPaymentMailVars(
	admin: SupabaseClient,
	lessonAgreementId: string,
	paymentCtaMarkdown: string,
): Promise<Record<string, string>> {
	const agreement = await loadAgreementClassContext(admin, lessonAgreementId);

	if (!agreement) {
		return buildAgreementCreatedPaymentMailVars({
			agreement: {
				day_of_week: 0,
				start_time: '',
				start_date: '',
				frequency: null,
				price_cents: null,
			},
			student: null,
			teacher: null,
			lessonTypeName: '',
			paymentCtaMarkdown,
			roomLabel: UNKNOWN_ROOM_LABEL,
		});
	}

	const [{ data: student }, { data: teacher }, { data: studentDob }, roomLabel] = await Promise.all([
		admin.from('profiles').select('first_name, last_name').eq('user_id', agreement.student_user_id).maybeSingle(),
		admin.from('profiles').select('first_name, last_name').eq('user_id', agreement.teacher_user_id).maybeSingle(),
		admin.from('profiles').select('date_of_birth').eq('user_id', agreement.student_user_id).maybeSingle(),
		loadScheduledClassRoomLabel(admin, agreement.room_id),
	]);

	return buildAgreementCreatedPaymentMailVars({
		agreement: {
			day_of_week: agreement.day_of_week,
			start_time: agreement.start_time,
			start_date: agreement.start_date,
			frequency: agreement.frequency as 'daily' | 'weekly' | 'biweekly' | 'monthly',
			price_cents: pickAgreementMailPriceCents(agreement, studentDob?.date_of_birth),
		},
		student,
		teacher,
		lessonTypeName: agreement.lessonTypeName,
		paymentCtaMarkdown,
		roomLabel,
	});
}

export async function countRecentPaymentLinkRequests(
	admin: SupabaseClient,
	lessonAgreementId: string,
	sinceIso: string,
): Promise<number> {
	const { count } = await admin
		.from('payment_link_requests')
		.select('id', { count: 'exact', head: true })
		.eq('lesson_agreement_id', lessonAgreementId)
		.gte('created_at', sinceIso);
	return count ?? 0;
}

export function paymentLinkRequestWindowStart(now = new Date()): string {
	return new Date(now.getTime() - 60 * 60 * 1000).toISOString();
}

export async function hasPaidOneOffPayment(admin: SupabaseClient, agreementId: string): Promise<boolean> {
	const { data } = await admin
		.from('agreement_one_off_payments')
		.select('id')
		.eq('agreement_id', agreementId)
		.eq('status', 'paid')
		.maybeSingle();
	return data != null;
}
