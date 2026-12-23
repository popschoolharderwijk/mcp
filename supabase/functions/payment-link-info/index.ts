// Public: validate payment-link token and return agreement + billing preview for /pay.
import { loadAgreementClassContext } from '../_shared/classes/loadAgreementClassContext.ts';
import { jsonResponse } from '../_shared/http/http.ts';
import { hasPaidOneOffPayment, verifyAgreementPaymentLink } from '../_shared/payment-link/paymentLink.ts';
import {
	buildArrangedPaymentLinkInfo,
	buildOpenPaymentLinkInfoFromComputed,
	buildPaymentLinkComputationFromLoadedParts,
	buildPaymentLinkParties,
	type PaymentLinkInfoAgreement,
} from '../_shared/payment-link/paymentLinkHelpers.ts';
import { beginPublicPaymentLinkTokenRequest } from '../_shared/payment-link/paymentLinkHttpHelpers.ts';
import { createPaymentLinkAdminClient } from '../_shared/payment-link/paymentLinkServiceClient.ts';

function toPaymentLinkInfoAgreement(
	loaded: NonNullable<Awaited<ReturnType<typeof loadAgreementClassContext>>>,
): PaymentLinkInfoAgreement {
	return {
		id: loaded.id,
		start_date: loaded.start_date,
		end_date: loaded.end_date,
		frequency: loaded.frequency,
		duration_minutes: loaded.duration_minutes,
		day_of_week: loaded.day_of_week,
		commitment_end: loaded.commitment_end,
		student_user_id: loaded.student_user_id,
		teacher_user_id: loaded.teacher_user_id,
		lesson_type_id: loaded.lesson_type_id,
		is_active: loaded.is_active,
		stripe_schedule_id: loaded.stripe_schedule_id,
		lesson_form_option_id: loaded.lesson_form_option_id,
		price_youth_cents: loaded.price_youth_cents,
		price_adult_cents: loaded.price_adult_cents,
		payment_mode: loaded.payment_mode,
		class_status: loaded.class_status,
		lesson_types: { name: loaded.lessonTypeName },
	};
}

async function loadPreviewParts(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreement: PaymentLinkInfoAgreement,
) {
	return Promise.all([
		admin.from('profiles').select('date_of_birth').eq('user_id', agreement.student_user_id).maybeSingle(),
		admin.from('app_settings').select('key, value').in('key', ['school_year', 'vat']),
	]);
}

async function computePreview(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreement: PaymentLinkInfoAgreement,
	today: string,
) {
	const [{ data: student }, { data: settingsRows }] = await loadPreviewParts(admin, agreement);
	return buildPaymentLinkComputationFromLoadedParts({
		agreement,
		today,
		dateOfBirth: student?.date_of_birth ?? null,
		option: {
			price_youth_cents: agreement.price_youth_cents,
			price_adult_cents: agreement.price_adult_cents,
		},
		settingsRows,
	});
}

async function loadActiveAgreement(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	agreementId: string,
	token: string,
): Promise<PaymentLinkInfoAgreement | null> {
	if (!(await verifyAgreementPaymentLink(admin, agreementId, token))) return null;
	const loaded = await loadAgreementClassContext(admin, agreementId);
	if (!paymentLinkInfoClassIsOpen(loaded)) return null;
	return toPaymentLinkInfoAgreement(loaded);
}

function paymentLinkInfoClassIsOpen(
	loaded: Awaited<ReturnType<typeof loadAgreementClassContext>>,
): loaded is NonNullable<typeof loaded> {
	if (!loaded?.is_active) return false;
	return loaded.class_status === 'active';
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

async function isPaymentArranged(
	admin: ReturnType<typeof createPaymentLinkAdminClient>,
	row: PaymentLinkInfoAgreement,
): Promise<boolean> {
	if (row.payment_mode === 'one_off') return hasPaidOneOffPayment(admin, row.id);
	return Boolean(row.stripe_schedule_id);
}

async function respondPaymentLinkInfo(agreementId: string, token: string): Promise<Response> {
	const admin = createPaymentLinkAdminClient();
	const row = await loadActiveAgreement(admin, agreementId, token);
	if (!row) return jsonResponse(200, { valid: false });
	const parties = await loadPaymentLinkParties(admin, row);
	if (await isPaymentArranged(admin, row)) return jsonResponse(200, buildArrangedPaymentLinkInfo(row, parties));
	return jsonResponse(200, await openPaymentLinkInfoPayload(admin, row, parties));
}

Deno.serve(async (req) => {
	const begun = await beginPublicPaymentLinkTokenRequest(req);
	if (!begun.ok) return begun.response;
	return respondPaymentLinkInfo(begun.agreementId, begun.token);
});
