// Public: validate payment-link token and return agreement + billing preview for /pay.
import { jsonResponse } from '../_shared/http/http.ts';
import { verifyAgreementPaymentLink } from '../_shared/payment-link/paymentLink.ts';
import {
	buildArrangedPaymentLinkInfo,
	buildOpenPaymentLinkInfoFromComputed,
	buildPaymentLinkComputationFromLoadedParts,
	buildPaymentLinkParties,
	type PaymentLinkInfoAgreement,
} from '../_shared/payment-link/paymentLinkHelpers.ts';
import { beginPublicPaymentLinkTokenRequest } from '../_shared/payment-link/paymentLinkHttpHelpers.ts';
import { createPaymentLinkAdminClient } from '../_shared/payment-link/paymentLinkServiceClient.ts';

async function loadPreviewParts(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreement: PaymentLinkInfoAgreement,
) {
	return Promise.all([
		admin.from('profiles').select('date_of_birth').eq('user_id', agreement.student_user_id).maybeSingle(),
		admin
			.from('lesson_type_options')
			.select('price_per_lesson_youth_cents, price_per_lesson_adult_cents')
			.eq('lesson_type_id', agreement.lesson_type_id)
			.eq('duration_minutes', agreement.duration_minutes)
			.eq('frequency', agreement.frequency)
			.maybeSingle(),
		admin.from('app_settings').select('key, value').in('key', ['school_year', 'vat']),
	]);
}

async function computePreview(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreement: PaymentLinkInfoAgreement,
	today: string,
) {
	const [{ data: student }, { data: option }, { data: settingsRows }] = await loadPreviewParts(admin, agreement);
	return buildPaymentLinkComputationFromLoadedParts({
		agreement,
		today,
		dateOfBirth: student?.date_of_birth ?? null,
		option,
		settingsRows,
	});
}

async function loadActiveAgreement(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
	token: string,
): Promise<PaymentLinkInfoAgreement | null> {
	if (!(await verifyAgreementPaymentLink(admin, agreementId, token))) return null;
	const { data } = await admin
		.from('lesson_agreements')
		.select(
			`id, start_date, end_date, frequency, duration_minutes, day_of_week, commitment_end,
			 student_user_id, teacher_user_id, lesson_type_id, is_active, stripe_schedule_id, lesson_types(name)`,
		)
		.eq('id', agreementId)
		.maybeSingle();
	if (!data?.is_active) return null;
	return data as PaymentLinkInfoAgreement;
}

async function loadPaymentLinkParties(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreement: PaymentLinkInfoAgreement,
) {
	const [{ data: student }, { data: teacher }] = await Promise.all([
		admin
			.from('profiles')
			.select('first_name, last_name, avatar_url, email')
			.eq('user_id', agreement.student_user_id)
			.maybeSingle(),
		admin
			.from('profiles')
			.select('first_name, last_name, avatar_url')
			.eq('user_id', agreement.teacher_user_id)
			.maybeSingle(),
	]);
	return buildPaymentLinkParties(student, teacher);
}

async function openPaymentLinkInfoPayload(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	row: PaymentLinkInfoAgreement,
	parties: Awaited<ReturnType<typeof loadPaymentLinkParties>>,
) {
	try {
		return buildOpenPaymentLinkInfoFromComputed(
			row,
			parties,
			await computePreview(admin, row, new Date().toISOString().slice(0, 10)),
		);
	} catch (e) {
		console.error('payment-link-info preview', e);
		return buildOpenPaymentLinkInfoFromComputed(row, parties, null);
	}
}

async function respondPaymentLinkInfo(agreementId: string, token: string): Promise<Response> {
	const admin = createPaymentLinkAdminClient();
	const row = await loadActiveAgreement(admin, agreementId, token);
	if (!row) return jsonResponse(200, { valid: false });
	const parties = await loadPaymentLinkParties(admin, row);
	if (row.stripe_schedule_id) return jsonResponse(200, buildArrangedPaymentLinkInfo(row, parties));
	return jsonResponse(200, await openPaymentLinkInfoPayload(admin, row, parties));
}

Deno.serve(async (req) => {
	const begun = await beginPublicPaymentLinkTokenRequest(req);
	if (!begun.ok) return begun.response;
	return respondPaymentLinkInfo(begun.agreementId, begun.token);
});
