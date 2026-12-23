/**
 * Fixed payment link per agreement: `/pay?agreement=<id>&t=<token>`.
 * Only the SHA-256 hash of the token is stored. No Deno/DB IO (Bun-testable).
 */

import { getDayNameFromDbIndex } from '../../../../src/lib/date/day-index.ts';
import { type FrequencyKey, getFrequencyLabel } from '../../../../src/lib/frequenciesHelpers.ts';
import type { PaymentLinkPreviewAmounts } from '../../../../src/lib/stripe/paymentLinkPreviewHelpers.ts';
import {
	buildBillingComputationFromLoadedData,
	buildPhasesForBilling,
	type LessonFrequency,
	pickAgeTariffForBillingMonth,
	resolveBillingSettingsFromAppRows,
} from '../billing/billingHelpers.ts';
import { buildOpeningInvoicePlan } from '../billing/catchUpInvoiceHelpers.ts';
import { billingMonthsPerSchoolYear } from '../billing/schoolYearBoundsHelpers.ts';
import { generateUrlToken, hashUrlToken, isPlausibleUrlToken, urlTokenMatches } from '../crypto/tokenCryptoHelpers.ts';

const PAYMENT_LINK_REQUESTS_PER_HOUR = 3;

export const PAYMENT_LINK_REQUEST_MESSAGE =
	'Als dit e-mailadres bij ons bekend is, krijg je binnen een paar minuten een mail met een nieuwe link.';

export function generatePaymentLinkToken(): string {
	return generateUrlToken();
}

export async function hashPaymentLinkToken(token: string): Promise<string> {
	return hashUrlToken(token);
}

export function isPlausiblePaymentLinkToken(token: string | null | undefined): token is string {
	return isPlausibleUrlToken(token);
}

export async function paymentLinkTokenMatches(
	token: string | null | undefined,
	storedHash: string | null | undefined,
): Promise<boolean> {
	return urlTokenMatches(token, storedHash);
}

export function buildPaymentLinkUrl(siteUrl: string, agreementId: string, token: string): string {
	const base = siteUrl.replace(/\/+$/, '');
	return `${base}/pay?agreement=${agreementId}&t=${encodeURIComponent(token)}`;
}

function normalizeEmail(email: string | null | undefined): string | null {
	const e = email?.trim().toLowerCase();
	return e ? e : null;
}

/** Recipient for confirmation and payment request: parent e-mail when known, otherwise the account. */
export function resolveBillingRecipient(input: {
	parentEmail: string | null | undefined;
	accountEmail: string | null | undefined;
}): string | null {
	return input.parentEmail?.trim() || input.accountEmail?.trim() || null;
}

export function buildBillingRecipientBundle(
	parentEmail: string | null | undefined,
	accountEmail: string | null | undefined,
): { recipient: string | null; parentEmail: string | null; accountEmail: string | null } {
	const parent = parentEmail ?? null;
	const account = accountEmail ?? null;
	return {
		parentEmail: parent,
		accountEmail: account,
		recipient: resolveBillingRecipient({ parentEmail: parent, accountEmail: account }),
	};
}

export function isPaymentLinkRequestAllowedAddress(
	requested: string,
	addresses: { parentEmail: string | null | undefined; accountEmail: string | null | undefined },
): boolean {
	const r = normalizeEmail(requested);
	if (!r) return false;
	return r === normalizeEmail(addresses.parentEmail) || r === normalizeEmail(addresses.accountEmail);
}

export function isValidEmailInput(email: unknown): email is string {
	return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Resolves who receives an issued payment link.
 * Arbitrary `recipient_email` is privileged-only — otherwise any student could use
 * the school mail domain as an open relay via their own agreement.
 */
export function resolveIssuePaymentRecipient(
	override: string | undefined,
	billingRecipient: string | null,
	canOverrideRecipient: boolean,
): { ok: true; recipient: string | null } | { ok: false; status: 400 | 403; error: string } {
	if (override === undefined || override.trim() === '') {
		return { ok: true, recipient: billingRecipient };
	}
	if (!canOverrideRecipient) {
		return { ok: false, status: 403, error: 'Geen rechten om de ontvanger te wijzigen' };
	}
	if (!isValidEmailInput(override)) {
		return { ok: false, status: 400, error: 'Ongeldig e-mailadres' };
	}
	return { ok: true, recipient: override.trim() };
}

/** After recipient resolve: require a payer address when issue-payment-link sends mail. */
export function resolveIssuedLinkRecipientGate(
	resolved: ReturnType<typeof resolveIssuePaymentRecipient>,
): { ok: true; recipient: string } | { ok: false; status: number; error: string } {
	if (!resolved.ok) return { ok: false, status: resolved.status, error: resolved.error };
	if (!resolved.recipient) {
		return { ok: false, status: 400, error: 'Geen e-mailadres voor betaler' };
	}
	return { ok: true, recipient: resolved.recipient };
}

export function isPaymentLinkRequestRateLimited(
	recentRequestCount: number,
	limit = PAYMENT_LINK_REQUESTS_PER_HOUR,
): boolean {
	return recentRequestCount >= limit;
}

export function buildPaymentLinkRequestResponse(): { ok: true; message: string } {
	return { ok: true, message: PAYMENT_LINK_REQUEST_MESSAGE };
}

/** True when the agreement started in an earlier calendar month than today. */
/**
 * Markdown CTA for the pay link (Dutch user-facing copy).
 * Email templates insert this via the `{{betaalblok}}` placeholder.
 */
export function buildPaymentLinkEmailHtml(paymentUrl: string): string {
	return `[Betaalmethode koppelen](${paymentUrl})

Of open deze link: [${paymentUrl}](${paymentUrl})`;
}

const STRIPE_PAYMENT_METHOD_LABEL = 'Stripe';

type AgreementPaymentMailAgreement = {
	day_of_week: number;
	start_time: string;
	start_date: string;
	frequency: FrequencyKey | null;
	price_cents: number | null;
};

type AgreementPaymentMailProfile = {
	first_name?: string | null;
	last_name?: string | null;
};

function formatAgreementPaymentMailPrice(priceCents: number | null | undefined): string {
	if (priceCents === null || priceCents === undefined) return '';
	return new Intl.NumberFormat('nl-NL', {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: 2,
	}).format(priceCents / 100);
}

function formatAgreementPaymentMailTime(time: string | null | undefined): string {
	if (!time) return '';
	return time.slice(0, 5);
}

export function buildAgreementPaymentMailDisplayName(
	firstName: string | null | undefined,
	lastName: string | null | undefined,
	fallback: string,
): string {
	return `${firstName ?? ''} ${lastName ?? ''}`.trim() || fallback;
}

export function extractAgreementPaymentMailLessonTypeName(
	lessonTypes: { name?: string } | { name?: string }[] | null | undefined,
): string {
	if (Array.isArray(lessonTypes)) return lessonTypes[0]?.name ?? '';
	return lessonTypes?.name ?? '';
}

/** Template vars for `agreement_created` when (re)sending a payment link. */
export function buildAgreementCreatedPaymentMailVars(input: {
	agreement: AgreementPaymentMailAgreement;
	student: AgreementPaymentMailProfile | null | undefined;
	teacher: AgreementPaymentMailProfile | null | undefined;
	lessonTypeName: string;
	paymentCtaMarkdown: string;
	roomLabel: string;
}): Record<string, string> {
	const { agreement } = input;
	return {
		leerling_naam: buildAgreementPaymentMailDisplayName(
			input.student?.first_name,
			input.student?.last_name,
			'leerling',
		),
		docent_naam: buildAgreementPaymentMailDisplayName(
			input.teacher?.first_name,
			input.teacher?.last_name,
			'docent',
		),
		les_type: input.lessonTypeName,
		frequentie: agreement.frequency ? getFrequencyLabel(agreement.frequency) : '',
		prijs_per_les: formatAgreementPaymentMailPrice(agreement.price_cents),
		dag: getDayNameFromDbIndex(agreement.day_of_week).toLowerCase(),
		tijd: formatAgreementPaymentMailTime(agreement.start_time),
		lokaal: input.roomLabel,
		startdatum: agreement.start_date,
		betaalmethode: STRIPE_PAYMENT_METHOD_LABEL,
		betaalblok: input.paymentCtaMarkdown,
	};
}

export interface PaymentLinkInfoAgreement {
	id: string;
	start_date: string;
	end_date: string | null;
	frequency: string;
	duration_minutes: number;
	day_of_week: number;
	commitment_end: string | null;
	student_user_id: string;
	teacher_user_id: string;
	lesson_type_id: string;
	is_active: boolean;
	stripe_schedule_id: string | null;
	lesson_form_option_id: string;
	price_youth_cents: number;
	price_adult_cents: number;
	payment_mode: 'subscription' | 'one_off';
	class_status: string;
	lesson_types: { name?: string } | null;
}

interface PaymentLinkPartyProfile {
	first_name: string | null;
	last_name: string | null;
	avatar_url: string | null;
	email: string | null;
}

interface PaymentLinkParties {
	student: PaymentLinkPartyProfile;
	teacher: PaymentLinkPartyProfile;
}

type PaymentLinkNameProfile = {
	first_name: string | null;
	last_name: string | null;
	avatar_url: string | null;
	email?: string | null;
} | null;

function toPaymentLinkPartyProfile(profile: PaymentLinkNameProfile): PaymentLinkPartyProfile {
	return {
		first_name: profile?.first_name ?? null,
		last_name: profile?.last_name ?? null,
		avatar_url: profile?.avatar_url ?? null,
		email: profile?.email ?? null,
	};
}

export function buildPaymentLinkParties(
	student: PaymentLinkNameProfile,
	teacher: PaymentLinkNameProfile,
): PaymentLinkParties {
	return {
		student: toPaymentLinkPartyProfile(student),
		teacher: toPaymentLinkPartyProfile(teacher),
	};
}

type PaymentLinkAgeTariff = 'youth' | 'adult';

type PaymentLinkOverviewCalc = {
	pricePerLessonCents: number;
	ageTariff: PaymentLinkAgeTariff;
};

export function resolveLessonTypeName(lessonTypes: { name?: string } | null | undefined): string {
	return lessonTypes?.name ?? 'Les';
}

function buildPaymentLinkAgreementFields(agreement: PaymentLinkInfoAgreement, parties: PaymentLinkParties) {
	return {
		lesson_type: resolveLessonTypeName(agreement.lesson_types),
		duration_minutes: agreement.duration_minutes,
		frequency: agreement.frequency,
		student: parties.student,
		teacher: parties.teacher,
		start_date: agreement.start_date,
		end_date: agreement.end_date,
		commitment_end: agreement.commitment_end,
	};
}

export function buildArrangedPaymentLinkInfo(agreement: PaymentLinkInfoAgreement, parties: PaymentLinkParties) {
	return {
		valid: true as const,
		arranged: true as const,
		...buildPaymentLinkAgreementFields(agreement, parties),
	};
}

export function buildPaymentLinkPreview(
	yearly: {
		monthlyCents: number;
		yearlyCents: number;
		lessonsCount: number;
	} | null,
	openingPlan: {
		kind: 'first_month' | 'catch_up';
		amountCents: number;
		fromMonth: string;
		toMonth: string;
		lines: readonly unknown[];
		proRata: boolean;
		proRataCents: number | null;
		missedLessons: number | null;
	} | null,
	calc: {
		pricePerLessonCents: number;
		billingMonths: number;
	} | null,
): PaymentLinkPreviewAmounts | null {
	if (!yearly || !calc) return null;
	const isCatchUp = openingPlan?.kind === 'catch_up' && openingPlan.amountCents > 0;
	const isFirstMonth = openingPlan?.kind === 'first_month';
	return {
		monthlyCents: yearly.monthlyCents,
		yearlyCents: yearly.yearlyCents,
		lessonsCount: yearly.lessonsCount,
		pricePerLessonCents: calc.pricePerLessonCents,
		billingMonths: calc.billingMonths,
		catchUp: isCatchUp,
		catchUpCents: isCatchUp ? openingPlan.amountCents : null,
		catchUpFromMonth: isCatchUp ? openingPlan.fromMonth : null,
		catchUpToMonth: isCatchUp ? openingPlan.toMonth : null,
		catchUpMonths: isCatchUp ? openingPlan.lines.length : null,
		proRata: openingPlan?.proRata ?? false,
		proRataCents: openingPlan?.proRata ? (openingPlan.proRataCents ?? 0) : null,
		missedLessons: openingPlan?.proRata ? (openingPlan.missedLessons ?? null) : null,
		firstMonth: isFirstMonth,
	};
}

export function buildOpenPaymentLinkInfo(
	agreement: PaymentLinkInfoAgreement,
	preview: PaymentLinkPreviewAmounts | null,
	parties: PaymentLinkParties,
	overview: PaymentLinkOverviewCalc | null = null,
) {
	return {
		valid: true as const,
		arranged: false as const,
		...buildPaymentLinkAgreementFields(agreement, parties),
		price_per_lesson_cents: overview?.pricePerLessonCents ?? null,
		age_tariff: overview?.ageTariff ?? null,
		preview,
	};
}

/** Maps optional preview/overview compute result into the public open-link payload. */
export function buildOpenPaymentLinkInfoFromComputed(
	agreement: PaymentLinkInfoAgreement,
	parties: PaymentLinkParties,
	computed: { preview: PaymentLinkPreviewAmounts; overview: PaymentLinkOverviewCalc } | null,
) {
	return buildOpenPaymentLinkInfo(agreement, computed?.preview ?? null, parties, computed?.overview ?? null);
}

/** Preview + overview for /pay from loaded student/option/app_settings rows. */
export function buildPaymentLinkComputationFromLoadedParts(input: {
	agreement: PaymentLinkInfoAgreement;
	today: string;
	dateOfBirth: string | null;
	option: {
		price_youth_cents: number | null;
		price_adult_cents: number | null;
	} | null;
	settingsRows: Array<{ key: string; value: unknown }> | null | undefined;
}): {
	preview: PaymentLinkPreviewAmounts;
	overview: PaymentLinkOverviewCalc;
} | null {
	if (!input.option) return null;
	if (input.agreement.payment_mode === 'one_off') {
		const tariff = input.dateOfBirth
			? pickAgeTariffForBillingMonth(input.dateOfBirth, `${input.today.slice(0, 7)}-01`)
			: 'adult';
		const pricePerLessonCents =
			tariff === 'youth' ? input.option.price_youth_cents : input.option.price_adult_cents;
		if (!pricePerLessonCents || pricePerLessonCents <= 0) return null;
		return {
			preview: {
				monthlyCents: pricePerLessonCents,
				yearlyCents: pricePerLessonCents,
				lessonsCount: 1,
				pricePerLessonCents,
				billingMonths: 1,
				catchUp: false,
				catchUpCents: null,
				catchUpFromMonth: null,
				catchUpToMonth: null,
				catchUpMonths: null,
				proRata: false,
				proRataCents: null,
				missedLessons: null,
				firstMonth: false,
			},
			overview: { pricePerLessonCents, ageTariff: tariff },
		};
	}
	const settings = resolveBillingSettingsFromAppRows(input.settingsRows);
	const billing = buildBillingComputationFromLoadedData({
		agreement: {
			...input.agreement,
			frequency: input.agreement.frequency as LessonFrequency,
		},
		option: input.option,
		dateOfBirth: input.dateOfBirth,
		today: input.today,
		schoolYearBounds: settings.schoolYearBounds,
		lessonWeeks: settings.lessonWeeks,
		ageThresholdYears: settings.ageThresholdYears,
	});
	if (billing.yearly.yearlyCents <= 0) return null;
	const openingPlan = buildOpeningInvoicePlan({
		startDate: input.agreement.start_date,
		today: input.today,
		phases: buildPhasesForBilling(billing),
		dayOfWeek: input.agreement.day_of_week,
		frequency: input.agreement.frequency as LessonFrequency,
		pricePerLessonCents: billing.pricePerLessonCents,
		schoolYearBounds: billing.schoolYearBounds,
	});
	const preview = buildPaymentLinkPreview(billing.yearly, openingPlan, {
		pricePerLessonCents: billing.pricePerLessonCents,
		billingMonths: billingMonthsPerSchoolYear(billing.schoolYearBounds),
	});
	if (!preview) return null;
	return {
		preview,
		overview: {
			pricePerLessonCents: billing.pricePerLessonCents,
			ageTariff: billing.tariff,
		},
	};
}
