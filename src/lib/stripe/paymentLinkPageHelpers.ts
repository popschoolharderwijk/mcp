/** Display helpers for the public /pay page. */

import { formatAgreementLessonTypeLabel, formatAgreementPeriodLabel } from '@/lib/agreements/agreementOverviewHelpers';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import { AGE_TARIFF_LABELS } from '@/lib/billing/ageTariff';
import { formatDbDateToUi } from '@/lib/date/date-format';

export interface PaymentLinkPreview {
	monthlyCents: number;
	yearlyCents: number;
	lessonsCount?: number;
	pricePerLessonCents?: number;
	billingMonths?: number;
	catchUp: boolean;
	catchUpCents: number | null;
	catchUpFromMonth: string | null;
	catchUpToMonth: string | null;
	catchUpMonths?: number | null;
}

/** Display YYYY-MM as MM-YYYY for Dutch pay-page copy. */
function formatBillingMonthLabel(month: string): string {
	return `${month.slice(5, 7)}-${month.slice(0, 4)}`;
}

function hasPaymentLinkCalculation(preview: PaymentLinkPreview): preview is PaymentLinkPreview & {
	lessonsCount: number;
	pricePerLessonCents: number;
	billingMonths: number;
} {
	return (
		typeof preview.lessonsCount === 'number' &&
		preview.lessonsCount > 0 &&
		typeof preview.pricePerLessonCents === 'number' &&
		preview.pricePerLessonCents > 0 &&
		typeof preview.billingMonths === 'number' &&
		preview.billingMonths > 0
	);
}

export type PaymentLinkCalculationRow = {
	/** Left column: arithmetic only (no restated total label). */
	formula: string;
	amountCents: number;
};

/**
 * Formula → amount rows for the Berekening section.
 * Empty when lessonsCount, pricePerLessonCents, or billingMonths are missing.
 */
export function buildPaymentLinkCalculationRows(preview: PaymentLinkPreview): PaymentLinkCalculationRow[] {
	if (!hasPaymentLinkCalculation(preview)) return [];
	const rows: PaymentLinkCalculationRow[] = [
		{
			formula: `Per schooljaar (${preview.lessonsCount} × ${formatCentsNl(preview.pricePerLessonCents)})`,
			amountCents: preview.yearlyCents,
		},
		{
			formula: `÷ ${preview.billingMonths} factuurmaanden`,
			amountCents: preview.monthlyCents,
		},
	];
	if (
		preview.catchUp &&
		preview.catchUpCents != null &&
		typeof preview.catchUpMonths === 'number' &&
		preview.catchUpMonths > 0
	) {
		rows.push({
			formula: `${preview.catchUpMonths} gemiste maanden × maandtermijn`,
			amountCents: preview.catchUpCents,
		});
	}
	return rows;
}

/** Short date range under the catch-up invoice amount label, or null. */
export function buildCatchUpRangeHint(preview: PaymentLinkPreview): string | null {
	if (!preview.catchUp || !preview.catchUpFromMonth || !preview.catchUpToMonth) return null;
	return `${formatBillingMonthLabel(preview.catchUpFromMonth)} t/m ${formatBillingMonthLabel(preview.catchUpToMonth)}`;
}

interface PaymentLinkPartyProfile {
	first_name: string | null;
	last_name: string | null;
	avatar_url: string | null;
	email?: string | null;
}

type PaymentLinkAgeTariff = 'youth' | 'adult';

export interface PaymentLinkInfo {
	valid: boolean;
	arranged?: boolean;
	lesson_type?: string;
	duration_minutes?: number;
	frequency?: string;
	student?: PaymentLinkPartyProfile;
	teacher?: PaymentLinkPartyProfile;
	start_date?: string;
	end_date?: string | null;
	commitment_end?: string | null;
	price_per_lesson_cents?: number | null;
	age_tariff?: PaymentLinkAgeTariff | null;
	preview?: PaymentLinkPreview | null;
}

/** Prefer agreement snapshot price; fall back to preview when snapshot missing. */
export function resolvePaymentLinkPriceCents(info: PaymentLinkInfo): number | null {
	if (typeof info.price_per_lesson_cents === 'number') return info.price_per_lesson_cents;
	const fromPreview = info.preview?.pricePerLessonCents;
	if (typeof fromPreview === 'number') return fromPreview;
	return null;
}

/** Student party fields for overview display (missing → null). */
export function paymentLinkStudentProfile(info: PaymentLinkInfo): {
	first_name: string | null;
	last_name: string | null;
	avatar_url: string | null;
	email: string | null;
} {
	return {
		first_name: null,
		last_name: null,
		avatar_url: null,
		email: null,
		...info.student,
	};
}

type PaymentLinkAgreementView = {
	student: ReturnType<typeof paymentLinkStudentProfile>;
	lessonTypeLabel: string;
	pricePerLessonEuros: number | null;
	ageTariffLabel: string;
	periodLabel: string;
	termText: string;
};

/** All agreement overview block fields for `/pay` (labels + price resolution). */
export function buildPaymentLinkAgreementView(info: PaymentLinkInfo): PaymentLinkAgreementView {
	const priceCents = resolvePaymentLinkPriceCents(info);
	return {
		student: paymentLinkStudentProfile(info),
		lessonTypeLabel: formatAgreementLessonTypeLabel({
			name: info.lesson_type,
			durationMinutes: info.duration_minutes ?? null,
			frequency: info.frequency ?? null,
		}),
		pricePerLessonEuros: priceCents == null ? null : priceCents / 100,
		ageTariffLabel: info.age_tariff ? AGE_TARIFF_LABELS[info.age_tariff] : '',
		periodLabel: formatAgreementPeriodLabel(info.start_date ?? '', info.end_date ?? null),
		termText: formatTermText(info.commitment_end, info.end_date),
	};
}

export function formatCentsNl(cents: number): string {
	return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

/** Commitment footnote for `/pay`; omit when a fixed end already equals the commitment floor. */
export function formatTermText(commitmentEnd: string | null | undefined, endDate: string | null | undefined): string {
	const commitment = commitmentEnd?.trim() ?? '';
	if (!commitment) return '';
	const end = endDate?.trim() ?? '';
	if (end && end === commitment) return '';
	const commitmentLine = `Minimale verbintenis tot en met ${formatDbDateToUi(commitment)}.`;
	if (end) return commitmentLine;
	return `${commitmentLine} Daarna loopt de overeenkomst per schooljaar door (tot 31 juli) en wordt stilzwijgend verlengd.`;
}

type PayPageView = 'loading' | 'completed' | 'arranged' | 'invalid' | 'details';

export function resolvePayPageView(input: {
	loadingInfo: boolean;
	completed: boolean;
	info: PaymentLinkInfo | null;
	error?: string | null;
	/** Present after Stripe redirect (`session_id`); webhook may still be writing the schedule. */
	hasCheckoutSession?: boolean;
}): PayPageView {
	if (input.loadingInfo) return 'loading';
	if (input.completed) return 'completed';
	if (input.error) return 'details';
	if (input.hasCheckoutSession) return 'loading';
	if (input.info?.arranged) return 'arranged';
	if (!input.info?.valid) return 'invalid';
	return 'details';
}

export function resolvePaymentLinkInfoFromInvoke(
	data: PaymentLinkInfo | null | undefined,
	invokeError: unknown,
): PaymentLinkInfo {
	if (invokeError || !data) return { valid: false };
	return data;
}

export async function resolveCheckoutStartError(startError: unknown, url: string | undefined): Promise<string> {
	if (!startError && url) return '';
	return getInvokeErrorMessage(startError, { fallback: 'Kon Stripe Checkout niet starten' });
}

/** Poll payment-link-info until the webhook has set the schedule. */
export const MANDATE_AWAIT_POLL_INTERVAL_MS = 1000;
export const MANDATE_AWAIT_MAX_ATTEMPTS = 45;

export function shouldSkipMandateAwait(
	sessionId: string | null,
	agreementId: string,
	token: string,
	completed: boolean,
): boolean {
	return !sessionId || !agreementId || !token || completed;
}

type MandateAwaitPollResult = 'completed' | 'continue' | 'timeout';

/** `attemptIndex` is 0-based after each poll response. */
export function resolveMandateAwaitPollResult(input: {
	arranged: boolean;
	attemptIndex: number;
	maxAttempts: number;
}): MandateAwaitPollResult {
	if (input.arranged) return 'completed';
	if (input.attemptIndex + 1 >= input.maxAttempts) return 'timeout';
	return 'continue';
}

export function resolveMandateAwaitTimeoutMessage(): string {
	return 'Je betaling is ontvangen, maar de machtiging is nog niet zichtbaar. Vernieuw de pagina over een moment, of neem contact op met de school.';
}

type MandateAwaitPollOutcome =
	| { status: 'completed'; info: PaymentLinkInfo }
	| { status: 'timeout'; info: PaymentLinkInfo };

/** Poll until payment-link-info reports arranged, or attempts are exhausted. */
export async function runMandateAwaitPoll(input: {
	fetchInfo: () => Promise<PaymentLinkInfo>;
	maxAttempts: number;
	intervalMs: number;
	sleep: (ms: number) => Promise<void>;
	isCancelled?: () => boolean;
}): Promise<MandateAwaitPollOutcome> {
	let attemptIndex = 0;
	let info: PaymentLinkInfo = { valid: false };
	while (!input.isCancelled?.()) {
		info = await input.fetchInfo();
		if (input.isCancelled?.()) break;
		const result = resolveMandateAwaitPollResult({
			arranged: Boolean(info.arranged),
			attemptIndex,
			maxAttempts: input.maxAttempts,
		});
		if (result === 'completed') return { status: 'completed', info };
		if (result === 'timeout') return { status: 'timeout', info };
		attemptIndex += 1;
		await input.sleep(input.intervalMs);
	}
	return { status: 'timeout', info };
}
