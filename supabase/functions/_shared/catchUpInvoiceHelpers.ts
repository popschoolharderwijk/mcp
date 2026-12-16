/**
 * Opening invoice math: first_month (pro-rata mid-month start) or catch_up (missed months).
 * Pro-rata = missed lesson occurrences before start_date in the start month (not calendar days).
 * Non-billing months omitted. No Deno/Stripe/Supabase imports (Bun-testable).
 */

import {
	type BillingComputation,
	type BillingPhase,
	buildPhases,
	buildPhasesForBilling,
	type LessonFrequency,
	nextSchoolYearWindow,
	resolveStartMonthProRata,
} from './billingHelpers.ts';
import type { SchoolYearBounds } from './schoolYearBoundsHelpers.ts';

type OpeningInvoiceKind = 'first_month' | 'catch_up';

interface OpeningLineItem {
	month: string;
	amountCents: number;
	isProrated: boolean;
}

/** True when the mandate month is after the agreement start month. */
export function needsCatchUpInvoice(startDate: string, today: string): boolean {
	return startDate.slice(0, 7) < today.slice(0, 7);
}

export interface OpeningInvoicePlan {
	kind: OpeningInvoiceKind;
	lines: OpeningLineItem[];
	fromMonth: string;
	toMonth: string;
	amountCents: number;
	proRata: boolean;
	proRataCents: number | null;
	missedLessons: number | null;
	/** Schedule phases with label <= this month are excluded (even when invoice amount is €0). */
	scheduleExcludeThroughMonth: string;
}

interface OpeningInvoicePlanInput {
	startDate: string;
	today: string;
	phases: BillingPhase[];
	dayOfWeek: number;
	frequency: LessonFrequency;
	pricePerLessonCents: number;
	schoolYearBounds?: SchoolYearBounds;
}

function phaseAmountForMonth(phases: BillingPhase[], month: string): number | null {
	const phase = phases.find((p) => p.label === month);
	return phase ? phase.amountCents : null;
}

function resolveProRataSnapshot(input: OpeningInvoicePlanInput): ReturnType<typeof resolveStartMonthProRata> {
	const startMonth = input.startDate.slice(0, 7);
	const monthlyCents = phaseAmountForMonth(input.phases, startMonth);
	if (monthlyCents == null || monthlyCents <= 0) return null;
	return resolveStartMonthProRata({
		startDate: input.startDate,
		dayOfWeek: input.dayOfWeek,
		frequency: input.frequency,
		monthlyCents,
		pricePerLessonCents: input.pricePerLessonCents,
		schoolYearBounds: input.schoolYearBounds,
	});
}

function amountForCatchUpMonth(
	phase: BillingPhase,
	startMonth: string,
	proRata: ReturnType<typeof resolveStartMonthProRata>,
): OpeningLineItem {
	if (phase.label === startMonth && proRata?.isProrated) {
		return {
			month: phase.label,
			amountCents: proRata.amountCents,
			isProrated: true,
		};
	}
	return {
		month: phase.label,
		amountCents: phase.amountCents,
		isProrated: false,
	};
}

/**
 * Line items for catch-up: phases in [start month, today month], start month may be pro-rata.
 * €0 lines omitted (fromMonth shifts to first positive line).
 */
function buildCatchUpLineItemsFromProRata(
	input: OpeningInvoicePlanInput,
	proRata: ReturnType<typeof resolveStartMonthProRata>,
): OpeningLineItem[] {
	if (!needsCatchUpInvoice(input.startDate, input.today)) return [];

	const from = input.startDate.slice(0, 7);
	const to = input.today.slice(0, 7);

	return input.phases
		.filter((phase) => phase.label >= from && phase.label <= to)
		.map((phase) => amountForCatchUpMonth(phase, from, proRata))
		.filter((line) => line.amountCents > 0);
}

export function buildCatchUpLineItems(input: OpeningInvoicePlanInput): OpeningLineItem[] {
	return buildCatchUpLineItemsFromProRata(input, resolveProRataSnapshot(input));
}

function proRataPreviewFields(proRata: ReturnType<typeof resolveStartMonthProRata>): {
	proRata: boolean;
	proRataCents: number | null;
	missedLessons: number | null;
} {
	if (!proRata?.isProrated) {
		return { proRata: false, proRataCents: null, missedLessons: null };
	}
	return {
		proRata: true,
		proRataCents: proRata.amountCents,
		missedLessons: proRata.missedLessons,
	};
}

/** Catch-up when mandate month > start month; otherwise null. */
export function buildCatchUpInvoicePlan(input: OpeningInvoicePlanInput): OpeningInvoicePlan | null {
	if (!needsCatchUpInvoice(input.startDate, input.today)) return null;

	const proRata = resolveProRataSnapshot(input);
	const lines = buildCatchUpLineItemsFromProRata(input, proRata);
	const amountCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
	const preview = proRataPreviewFields(proRata);
	const scheduleExcludeThroughMonth = input.today.slice(0, 7);

	if (lines.length === 0 || amountCents <= 0) {
		// Still exclude covered months from the schedule (e.g. all €0).
		return {
			kind: 'catch_up',
			lines: [],
			fromMonth: scheduleExcludeThroughMonth,
			toMonth: scheduleExcludeThroughMonth,
			amountCents: 0,
			...preview,
			scheduleExcludeThroughMonth,
		};
	}

	return {
		kind: 'catch_up',
		lines,
		fromMonth: lines[0].month,
		toMonth: lines[lines.length - 1].month,
		amountCents,
		...preview,
		scheduleExcludeThroughMonth,
	};
}

/**
 * first_month (mandate on/before start month + pro-rata) or catch_up.
 * Returns a plan whenever the start month must leave the schedule (incl. €0 first_month).
 */
export function buildOpeningInvoicePlan(input: OpeningInvoicePlanInput): OpeningInvoicePlan | null {
	const catchUp = buildCatchUpInvoicePlan(input);
	if (catchUp) return catchUp;

	const proRata = resolveProRataSnapshot(input);
	if (!proRata?.isProrated) return null;

	const preview = proRataPreviewFields(proRata);
	const lines =
		proRata.amountCents > 0
			? [{ month: proRata.month, amountCents: proRata.amountCents, isProrated: true as const }]
			: [];

	return {
		kind: 'first_month',
		lines,
		fromMonth: proRata.month,
		toMonth: proRata.month,
		amountCents: proRata.amountCents,
		...preview,
		scheduleExcludeThroughMonth: proRata.month,
	};
}

/** Keep schedule phases that start after the opening coverage month (YYYY-MM). */
export function filterPhasesAfterCatchUpMonth(phases: BillingPhase[], catchUpThroughMonth: string): BillingPhase[] {
	return phases.filter((phase) => phase.label > catchUpThroughMonth);
}

function openingPlanInputFromBilling(billing: BillingComputation, today: string) {
	return {
		startDate: billing.agreement.start_date,
		today,
		phases: buildPhasesForBilling(billing),
		dayOfWeek: billing.agreement.day_of_week,
		frequency: billing.agreement.frequency,
		pricePerLessonCents: billing.pricePerLessonCents,
		schoolYearBounds: billing.schoolYearBounds,
	};
}

/** Open-ended July (empty after exclude) → next school-year phases, still excluding covered months. */
function extendOpenEndedPhasesAfterOpening(
	billing: BillingComputation,
	filtered: BillingPhase[],
	excludeThroughMonth: string | null,
): BillingPhase[] {
	if (filtered.length > 0) return filtered;
	if (billing.agreement.end_date) return filtered;

	const nextSy = nextSchoolYearWindow(billing.schoolYear, billing.schoolYearBounds);
	const extended = buildPhases(
		nextSy.start,
		nextSy.end,
		{
			youthMonthlyCents: billing.youthMonthlyCents,
			adultMonthlyCents: billing.adultMonthlyCents,
			dateOfBirth: billing.dateOfBirth,
			ageThresholdYears: billing.ageThresholdYears,
		},
		billing.schoolYearBounds,
	);
	if (!excludeThroughMonth) return extended;
	return filterPhasesAfterCatchUpMonth(extended, excludeThroughMonth);
}

/** Opening exclude + optional next-SY extension for open-ended agreements. */
export function resolveSchedulePhases(
	billing: BillingComputation,
	today: string,
): { phases: BillingPhase[]; openingPlan: OpeningInvoicePlan | null } {
	const allPhases = buildPhasesForBilling(billing);
	const openingPlan = buildOpeningInvoicePlan(openingPlanInputFromBilling(billing, today));
	const excludeThrough = openingPlan?.scheduleExcludeThroughMonth ?? null;
	const filtered = excludeThrough ? filterPhasesAfterCatchUpMonth(allPhases, excludeThrough) : allPhases;
	const phases = extendOpenEndedPhasesAfterOpening(billing, filtered, excludeThrough);
	return { phases, openingPlan };
}

/** Single global catch-up Product for all agreements. */
export const STRIPE_CATCH_UP_PRODUCT_NAME = 'Inhalen lesgeld';
export const STRIPE_CATCH_UP_PRODUCT_SCOPE = 'global';

/** Concurrent webhooks share one catch-up Product create. */
export function buildCatchUpProductIdempotencyKey(): string {
	return 'mcp_catchup_product_global';
}

/** Fresh key when the stable create key replayed a deleted Product after a catalog wipe. */
export function buildCatchUpProductRecoveryIdempotencyKey(nonce: string): string {
	return `mcp_catchup_product_global_recreate_${nonce}`;
}

/** Prefer the shared catalog product; ignore legacy per-agreement catch-up products. */
export function buildCatchUpProductSearchQuery(): string {
	return `metadata['kind']:'catch_up' AND metadata['scope']:'${STRIPE_CATCH_UP_PRODUCT_SCOPE}'`;
}

type CatchUpProductCandidate = {
	id: string;
	active?: boolean | null;
	deleted?: boolean | null;
	name?: string | null;
	metadata?: Record<string, string> | null;
};

/** Live Product usable for Prices / invoice `price_data.product` (not deleted / inactive). */
export function isUsableStripeProduct(product: {
	id?: string | null;
	active?: boolean | null;
	deleted?: boolean | null;
}): boolean {
	if (!product.id) return false;
	if (product.deleted) return false;
	if (product.active === false) return false;
	return true;
}

function asErrorRecord(err: unknown): Record<string, unknown> | null {
	return typeof err === 'object' && err !== null ? (err as Record<string, unknown>) : null;
}

/** Stripe error `code` from Error-like or raw API objects. */
export function readStripeErrorCode(err: unknown): string | null {
	const record = asErrorRecord(err);
	if (!record) return null;
	if (typeof record.code === 'string') return record.code;
	const raw = asErrorRecord(record.raw);
	if (raw && typeof raw.code === 'string') return raw.code;
	return null;
}

export function isStripeResourceMissingError(err: unknown): boolean {
	return readStripeErrorCode(err) === 'resource_missing';
}

export function isStripeIdempotencyKeyInUseError(err: unknown): boolean {
	return readStripeErrorCode(err) === 'idempotency_key_in_use';
}

/**
 * Delay before retrying a catch-up Stripe write, or null when the error is final.
 * Shared by checkout.session.completed / setup_intent.succeeded races on one idempotency key.
 */
export function catchUpIdempotencyRetryDelayMs(
	err: unknown,
	attempt: number,
	maxAttempts: number,
	baseDelayMs: number,
): number | null {
	if (!isStripeIdempotencyKeyInUseError(err)) return null;
	if (attempt >= maxAttempts) return null;
	return baseDelayMs * attempt;
}

/** Active global catch-up product, or null when search only returned legacy/inactive rows. */
export function pickActiveGlobalCatchUpProductId(products: CatchUpProductCandidate[]): string | null {
	for (const product of products) {
		if (product.active === false) continue;
		if (product.metadata?.kind !== 'catch_up') continue;
		if (product.metadata?.scope !== STRIPE_CATCH_UP_PRODUCT_SCOPE) continue;
		return product.id;
	}
	return null;
}

/**
 * Active catch-up product not pinned to one lesson agreement.
 * Used when the global-scope search finds nothing (older shared catalog rows).
 */
export function pickAdoptableLegacyCatchUpProductId(products: CatchUpProductCandidate[]): string | null {
	for (const product of products) {
		if (product.active === false) continue;
		if (product.metadata?.kind !== 'catch_up') continue;
		if (product.metadata?.lesson_agreement_id) continue;
		return product.id;
	}
	return null;
}

/** Draft catch-up invoices need line items before finalize; non-draft means another attempt finished. */
export function catchUpDraftNeedsLineItems(invoice: {
	status?: string | null;
	lines?: { data?: readonly unknown[] | null } | null;
}): boolean {
	return invoice.status === 'draft' && (invoice.lines?.data?.length ?? 0) === 0;
}

/** Includes attemptId so same-attempt retries share the key; new attempts create only when none are reusable. */
function buildCatchUpInvoiceIdempotencyKey(
	agreementId: string,
	fromMonth: string,
	toMonth: string,
	attemptId: string,
): string {
	return `mcp_catchup_invoice_${agreementId}_${fromMonth}_${toMonth}_${attemptId}`;
}

type OpeningInvoiceLike = {
	id: string;
	status?: string | null;
	metadata?: { kind?: string | null; lesson_agreement_id?: string | null } | null;
};

function isReusableOpeningInvoiceStatus(status: string | null | undefined): boolean {
	return status === 'draft' || status === 'open' || status === 'paid';
}

function isOpeningInvoiceKind(kind: string | null | undefined): kind is OpeningInvoiceKind {
	return kind === 'catch_up' || kind === 'first_month';
}

/** Prefer an existing draft/open/paid opening invoice so rematch never charges twice. Newest-first lists. */
export function pickReusableOpeningInvoice<T extends OpeningInvoiceLike>(
	invoices: T[],
	lessonAgreementId: string,
	kind?: OpeningInvoiceKind,
): T | null {
	for (const invoice of invoices) {
		const invoiceKind = invoice.metadata?.kind;
		if (!isOpeningInvoiceKind(invoiceKind)) continue;
		if (kind && invoiceKind !== kind) continue;
		if (
			invoice.metadata?.lesson_agreement_id === lessonAgreementId &&
			isReusableOpeningInvoiceStatus(invoice.status)
		) {
			return invoice;
		}
	}
	return null;
}

/** Stripe expandable id field (string or object). */
export function stripeExpandableId(value: string | { id: string } | null | undefined): string | null {
	if (!value) return null;
	if (typeof value === 'string') return value;
	return value.id;
}

export function needsCatchUpPaymentMethodUpdate(
	currentPaymentMethodId: string | null,
	nextPaymentMethodId: string | undefined,
): boolean {
	return Boolean(nextPaymentMethodId) && currentPaymentMethodId !== nextPaymentMethodId;
}

type ExistingCatchUpSettleKind = 'done' | 'pay_open' | 'finalize_draft';

/** How to settle a reusable catch-up already on the customer. */
export function resolveExistingCatchUpSettleKind(status: string | null | undefined): ExistingCatchUpSettleKind {
	if (status === 'open') return 'pay_open';
	if (status === 'draft') return 'finalize_draft';
	return 'done';
}

function formatMonthDisplay(month: string): string {
	return `${month.slice(5, 7)}-${month.slice(0, 4)}`;
}

/** Dutch Stripe invoice copy (identifiers stay English). */
const STRIPE_TUITION_LINE_PREFIX = 'Lesgeld';
const STRIPE_CATCH_UP_INVOICE_SUFFIX = '(inhaalfactuur)';
const STRIPE_PRORATA_SUFFIX = '(naar rato)';

export function catchUpLineDescription(month: string, isProrated = false): string {
	const base = `${STRIPE_TUITION_LINE_PREFIX} ${formatMonthDisplay(month)}`;
	return isProrated ? `${base} ${STRIPE_PRORATA_SUFFIX}` : base;
}

export function catchUpInvoiceDescription(fromMonth: string, toMonth: string): string {
	return `${STRIPE_TUITION_LINE_PREFIX} ${formatMonthDisplay(fromMonth)} t/m ${formatMonthDisplay(toMonth)} ${STRIPE_CATCH_UP_INVOICE_SUFFIX}`;
}

export function openingInvoiceDescription(plan: OpeningInvoicePlan): string {
	if (plan.kind === 'first_month') {
		return catchUpLineDescription(plan.fromMonth, plan.proRata);
	}
	return catchUpInvoiceDescription(plan.fromMonth, plan.toMonth);
}

export function buildOpeningInvoiceIdempotencyKey(
	kind: OpeningInvoiceKind,
	agreementId: string,
	fromMonth: string,
	toMonth: string,
	attemptId: string,
): string {
	if (kind === 'first_month') {
		return `mcp_first_month_invoice_${agreementId}_${fromMonth}_${attemptId}`;
	}
	return buildCatchUpInvoiceIdempotencyKey(agreementId, fromMonth, toMonth, attemptId);
}

export function buildOpeningFinalizeIdempotencyKey(
	kind: OpeningInvoiceKind,
	agreementId: string,
	fromMonth: string,
	toMonth: string,
	attemptId: string,
): string {
	return `${buildOpeningInvoiceIdempotencyKey(kind, agreementId, fromMonth, toMonth, attemptId)}_finalize`;
}

export function buildOpeningLineIdempotencyKey(
	kind: OpeningInvoiceKind,
	agreementId: string,
	fromMonth: string,
	toMonth: string,
	month: string,
	attemptId: string,
): string {
	return `${buildOpeningInvoiceIdempotencyKey(kind, agreementId, fromMonth, toMonth, attemptId)}_item_${month}`;
}
