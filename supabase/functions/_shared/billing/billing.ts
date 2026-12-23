// Shared billing helpers for Stripe subscription schedules.
// Pure billing math lives in billingHelpers.ts (Bun-testable); this file owns DB/Stripe IO.

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type Stripe from 'npm:stripe@23.3.0';
import { loadAgreementClassContext } from '../classes/loadAgreementClassContext.ts';
import { applyCanceledScheduleLocally } from '../stripe/subscriptionScheduleCancel.ts';
import { writeSubscriptionState } from '../stripe/subscriptionStorage.ts';
import {
	type AgeTariff,
	assembleBillingContextFromLoadedRows,
	assertHasBillingPhases,
	assertPositiveYearlyCents,
	type BillingComputation,
	type BillingPhase,
	buildAgreementStripeMetadata,
	buildLessonFormOptionProductSearchQuery,
	buildLessonPhasePriceIdempotencyKey,
	buildLessonPhasePriceRecoveryIdempotencyKey,
	buildLessonProductIdempotencyKey,
	buildLessonProductRecoveryIdempotencyKey,
	buildPhasesForBilling,
	buildSetupScheduleIdempotencyKey,
	buildStripeTuitionPriceNickname,
	buildStripeTuitionProductName,
	EMPTY_BILLING_WINDOW_MESSAGE,
	formatBillingSchoolYearLabel,
	isEmptyBillingWindowError,
	isTerminalScheduleStatus,
	type LessonFrequency,
	pickSharedRecurringMonthlyPriceId,
	resolveBillingSettingsFromAppRows,
	resolveStripeSubscriptionId,
	type YearlyResult,
} from './billingHelpers.ts';
import { issueOpeningInvoice, retrieveUsableStripeProductId } from './catchUpInvoice.ts';
import {
	isStripeResourceMissingError,
	isUsableStripeProduct,
	type OpeningInvoicePlan,
	resolveSchedulePhases,
} from './catchUpInvoiceHelpers.ts';
import { cancelScheduleIfActive } from './forceStartSubscriptionCore.ts';
import {
	alignFuturePhasePayloads,
	collectKeptSchedulePhases,
	inheritSchedulePaymentMethod,
} from './rebuildScheduleHelpers.ts';
import {
	assertAgreementPeriodUpdateAllowed,
	hasStripeScheduleId,
	planFutureScheduleRewrite,
	resolveStripePeriodUpdatePlan,
} from './updateAgreementPeriodHelpers.ts';

export { buildSetupScheduleIdempotencyKey };

interface ScheduleContext {
	lessonAgreementId: string;
	customerId: string;
	defaultPaymentMethod?: string;
	/** When set (setup/checkout flows), concurrent creates share one Stripe schedule. */
	idempotencyKey?: string;
	/** Mandate attempt (SetupIntent id / direct_*); scopes catch-up invoice idempotency. */
	attemptId: string;
}

interface BuiltSchedule {
	scheduleId: string;
	subscriptionId: string | null;
	yearly: YearlyResult;
	tariff: AgeTariff;
	pricePerLessonCents: number;
	periodStart: string;
	periodEnd: string;
}

interface StripePhasePayload {
	items: Array<Record<string, unknown>>;
	duration?: { interval: 'month'; interval_count: number };
	start_date?: number;
	end_date?: number;
	proration_behavior: 'none';
	collection_method: 'charge_automatically';
	metadata: Record<string, string>;
	default_payment_method?: string;
}

async function retrieveUsableStripePriceId(stripe: Stripe, priceId: string): Promise<string | null> {
	try {
		const price = await stripe.prices.retrieve(priceId);
		return isUsableStripeProduct(price) ? price.id : null;
	} catch (e) {
		if (isStripeResourceMissingError(e)) return null;
		throw e;
	}
}

function lessonProductCreateParams(lessonFormOptionId: string, productName: string): Stripe.ProductCreateParams {
	return {
		name: productName,
		metadata: { lesson_form_option_id: lessonFormOptionId },
	};
}

async function createLessonProduct(stripe: Stripe, lessonFormOptionId: string, productName: string): Promise<string> {
	const params = lessonProductCreateParams(lessonFormOptionId, productName);
	const created = await stripe.products.create(params, {
		idempotencyKey: buildLessonProductIdempotencyKey(lessonFormOptionId),
	});
	const usableId = await retrieveUsableStripeProductId(stripe, created.id);
	if (usableId) return usableId;

	const recovered = await stripe.products.create(params, {
		idempotencyKey: buildLessonProductRecoveryIdempotencyKey(lessonFormOptionId, crypto.randomUUID()),
	});
	return recovered.id;
}

/** Shared tuition Product per lesson_form_option (search → verify → idempotent create). */
async function ensureLessonProduct(stripe: Stripe, lessonFormOptionId: string, productName: string): Promise<string> {
	const found = await stripe.products.search({
		query: buildLessonFormOptionProductSearchQuery(lessonFormOptionId),
		limit: 1,
	});
	const existing = found.data[0];
	if (existing) {
		const usableId = await retrieveUsableStripeProductId(stripe, existing.id);
		if (usableId) {
			if (existing.name !== productName) {
				await stripe.products.update(usableId, { name: productName });
			}
			return usableId;
		}
	}

	return createLessonProduct(stripe, lessonFormOptionId, productName);
}

function lessonPriceCreateParams(
	productId: string,
	lessonFormOptionId: string,
	amountCents: number,
	nickname: string,
): Stripe.PriceCreateParams {
	return {
		currency: 'eur',
		product: productId,
		unit_amount: amountCents,
		recurring: { interval: 'month', interval_count: 1 },
		nickname,
		metadata: {
			lesson_form_option_id: lessonFormOptionId,
			amount_cents: String(amountCents),
		},
	};
}

async function createLessonRecurringMonthlyPrice(
	stripe: Stripe,
	productId: string,
	lessonFormOptionId: string,
	amountCents: number,
	nickname: string,
): Promise<string> {
	const params = lessonPriceCreateParams(productId, lessonFormOptionId, amountCents, nickname);
	const created = await stripe.prices.create(params, {
		idempotencyKey: buildLessonPhasePriceIdempotencyKey(lessonFormOptionId, amountCents),
	});
	const usableId = await retrieveUsableStripePriceId(stripe, created.id);
	if (usableId) return usableId;

	const recovered = await stripe.prices.create(params, {
		idempotencyKey: buildLessonPhasePriceRecoveryIdempotencyKey(
			lessonFormOptionId,
			amountCents,
			crypto.randomUUID(),
		),
	});
	return recovered.id;
}

async function ensureRecurringMonthlyPrice(
	stripe: Stripe,
	productId: string,
	lessonFormOptionId: string,
	amountCents: number,
	nickname: string,
): Promise<string> {
	const listed = await stripe.prices.list({ product: productId, active: true, limit: 100 });
	const existingId = pickSharedRecurringMonthlyPriceId(listed.data, amountCents);
	if (existingId) return existingId;

	return createLessonRecurringMonthlyPrice(stripe, productId, lessonFormOptionId, amountCents, nickname);
}

function buildStripePhasePayload(
	priceId: string,
	label: string,
	agreementMetadata: Record<string, string>,
	defaultPm?: string,
): StripePhasePayload {
	return {
		items: [{ price: priceId, quantity: 1 }],
		duration: { interval: 'month', interval_count: 1 },
		proration_behavior: 'none',
		collection_method: 'charge_automatically',
		metadata: { ...agreementMetadata, phase_label: label },
		...(defaultPm ? { default_payment_method: defaultPm } : {}),
	};
}

async function toStripePhasePayloads(
	stripe: Stripe,
	phases: BillingPhase[],
	agreement: BillingComputation['agreement'],
	tuition: {
		lessonFormOptionId: string;
		productName: string;
	},
	defaultPm?: string,
): Promise<StripePhasePayload[]> {
	const agreementMetadata = buildAgreementStripeMetadata(agreement);
	const productId = await ensureLessonProduct(stripe, tuition.lessonFormOptionId, tuition.productName);
	const priceIdByAmount = new Map<number, string>();
	const payloads: StripePhasePayload[] = [];
	for (const phase of phases) {
		let priceId = priceIdByAmount.get(phase.amountCents);
		if (!priceId) {
			priceId = await ensureRecurringMonthlyPrice(
				stripe,
				productId,
				tuition.lessonFormOptionId,
				phase.amountCents,
				buildStripeTuitionPriceNickname(phase.tariff),
			);
			priceIdByAmount.set(phase.amountCents, priceId);
		}
		payloads.push(buildStripePhasePayload(priceId, phase.label, agreementMetadata, defaultPm));
	}
	return payloads;
}

type AgreementRow = BillingComputation['agreement'] & {
	is_active: boolean;
	stripe_schedule_id?: string | null;
	commitment_end?: string | null;
	lesson_form_option_id: string;
	price_youth_cents: number;
	price_adult_cents: number;
	class_status: string;
	payment_mode: 'subscription' | 'one_off';
};

function assertSubscriptionBillingAllowed(agreement: AgreementRow): void {
	if (agreement.class_status !== 'active') {
		throw new Error('Betaling is pas mogelijk als de klas actief is');
	}
	if (agreement.payment_mode !== 'subscription') {
		throw new Error('Deze overeenkomst gebruikt een eenmalige betaling');
	}
}

async function loadAgreementRow(admin: SupabaseClient, lessonAgreementId: string): Promise<AgreementRow> {
	const loaded = await loadAgreementClassContext(admin, lessonAgreementId);
	if (!loaded) throw new Error('Overeenkomst niet gevonden');
	return {
		id: loaded.id,
		student_user_id: loaded.student_user_id,
		lesson_type_id: loaded.lesson_type_id,
		frequency: loaded.frequency as LessonFrequency,
		duration_minutes: loaded.duration_minutes,
		day_of_week: loaded.day_of_week,
		start_date: loaded.start_date,
		end_date: loaded.end_date,
		is_active: loaded.is_active,
		stripe_schedule_id: loaded.stripe_schedule_id,
		commitment_end: loaded.commitment_end,
		lesson_form_option_id: loaded.lesson_form_option_id,
		price_youth_cents: loaded.price_youth_cents,
		price_adult_cents: loaded.price_adult_cents,
		class_status: loaded.class_status,
		payment_mode: loaded.payment_mode,
	};
}

async function loadLessonFormOptionRow(
	admin: SupabaseClient,
	agreement: AgreementRow,
): Promise<{
	id: string;
	price_youth_cents: number | null;
	price_adult_cents: number | null;
	lessonFormName: string | null;
}> {
	const { data: option, error } = await admin
		.from('lesson_form_options')
		.select('id, price_youth_cents, price_adult_cents, lesson_forms(name)')
		.eq('id', agreement.lesson_form_option_id)
		.maybeSingle();
	if (error) throw new Error(`Kon prijsopties niet laden: ${error.message}`);
	if (!option) throw new Error('Geen prijs ingesteld voor deze duur/frequentie.');
	return {
		id: option.id,
		price_youth_cents: agreement.price_youth_cents,
		price_adult_cents: agreement.price_adult_cents,
		lessonFormName: firstJoinName(
			(option as { lesson_forms?: { name?: string } | { name?: string }[] | null }).lesson_forms,
		),
	};
}

function firstJoinName(value: { name?: string } | { name?: string }[] | null | undefined): string | null {
	if (value == null) return null;
	const row = Array.isArray(value) ? value[0] : value;
	return row?.name?.trim() || null;
}

async function loadBillingContext(
	admin: SupabaseClient,
	lessonAgreementId: string,
	endDateOverride?: string | null,
	phaseAnchorDate?: string | null,
): Promise<{
	billing: BillingComputation;
	lessonFormOptionId: string;
	lessonFormName: string | null;
	agreement: AgreementRow;
}> {
	const agreement = await loadAgreementRow(admin, lessonAgreementId);
	assertSubscriptionBillingAllowed(agreement);
	const agreementForBilling = endDateOverride === undefined ? agreement : { ...agreement, end_date: endDateOverride };
	const [option, studentResult, settingsResult] = await Promise.all([
		loadLessonFormOptionRow(admin, agreementForBilling),
		admin.from('profiles').select('date_of_birth').eq('user_id', agreement.student_user_id).maybeSingle(),
		admin.from('app_settings').select('key, value').in('key', ['school_year', 'vat']),
	]);
	const settings = resolveBillingSettingsFromAppRows(settingsResult.data);
	const assembled = assembleBillingContextFromLoadedRows({
		agreement: agreementForBilling,
		option,
		student: studentResult.data,
		lessonForm: option.lessonFormName ? { name: option.lessonFormName } : null,
		today: new Date().toISOString().slice(0, 10),
		schoolYearBounds: settings.schoolYearBounds,
		lessonWeeks: settings.lessonWeeks,
		ageThresholdYears: settings.ageThresholdYears,
		phaseAnchorDate,
	});
	return { ...assembled, agreement };
}

function buildTuitionProductContext(
	billing: BillingComputation,
	lessonFormOptionId: string,
	lessonFormName: string | null,
): {
	lessonFormOptionId: string;
	productName: string;
} {
	return {
		lessonFormOptionId,
		productName: buildStripeTuitionProductName({
			lessonFormName,
			durationMinutes: billing.agreement.duration_minutes,
			frequency: billing.agreement.frequency,
		}),
	};
}

function firstPhasePriceId(stripePhases: StripePhasePayload[]): string {
	return (stripePhases[0]?.items?.[0] as { price?: string } | undefined)?.price ?? '';
}

async function persistCreatedSchedule(
	admin: SupabaseClient,
	ctx: ScheduleContext,
	schedule: Stripe.SubscriptionSchedule,
	phases: BillingPhase[],
	stripePhases: StripePhasePayload[],
): Promise<string | null> {
	const subscriptionId = resolveStripeSubscriptionId(schedule.subscription);
	await admin.from('lesson_agreements').update({ stripe_schedule_id: schedule.id }).eq('id', ctx.lessonAgreementId);
	await writeSubscriptionState(admin, {
		lesson_agreement_id: ctx.lessonAgreementId,
		stripe_customer_id: ctx.customerId,
		stripe_subscription_id: subscriptionId,
		stripe_price_id: firstPhasePriceId(stripePhases),
		stripe_schedule_id: schedule.id,
		status: 'scheduled',
		current_period_start: new Date(phases[0].startUnix * 1000).toISOString(),
		current_period_end: new Date(phases[0].endUnix * 1000).toISOString(),
		default_payment_method_brand: ctx.defaultPaymentMethod ? 'sepa_debit' : null,
	});
	return subscriptionId;
}

function schoolYearLabelForPhases(billing: BillingComputation, phases: BillingPhase[]): string {
	const firstLabel = phases[0]?.label ?? `${billing.schoolYear.startYear}-09`;
	const year = Number(firstLabel.slice(0, 4));
	const month = Number(firstLabel.slice(5, 7));
	const startYear = month >= billing.schoolYearBounds.start_month ? year : year - 1;
	return formatBillingSchoolYearLabel(startYear);
}

/** Create a Stripe Subscription Schedule with one phase per billing month. */
export async function createScheduleForAgreement(
	admin: SupabaseClient,
	stripe: Stripe,
	ctx: ScheduleContext,
): Promise<BuiltSchedule> {
	const today = new Date().toISOString().slice(0, 10);
	const { billing, lessonFormOptionId, lessonFormName } = await loadBillingContext(admin, ctx.lessonAgreementId);
	assertPositiveYearlyCents(billing.yearly.yearlyCents);

	const { phases, openingPlan } = resolveSchedulePhases(billing, today);
	assertHasBillingPhases(phases.length);

	const tuition = buildTuitionProductContext(billing, lessonFormOptionId, lessonFormName);
	const agreementMetadata = buildAgreementStripeMetadata(billing.agreement);
	const schoolYearLabel = schoolYearLabelForPhases(billing, phases);
	const stripePhases = await toStripePhasePayloads(
		stripe,
		phases,
		billing.agreement,
		tuition,
		ctx.defaultPaymentMethod,
	);
	const schedule = await stripe.subscriptionSchedules.create(
		{
			customer: ctx.customerId,
			start_date: phases[0].startUnix,
			end_behavior: 'release',
			billing_mode: { type: 'flexible' },
			phases: stripePhases,
			metadata: {
				...agreementMetadata,
				school_year: schoolYearLabel,
			},
		},
		ctx.idempotencyKey ? { idempotencyKey: ctx.idempotencyKey } : undefined,
	);

	const subscriptionId = await persistCreatedSchedule(admin, ctx, schedule, phases, stripePhases);

	if (openingPlan) {
		await settleOpeningInvoiceForContext(stripe, ctx, billing, lessonFormOptionId, lessonFormName, openingPlan);
	}

	return {
		scheduleId: schedule.id,
		subscriptionId,
		yearly: billing.yearly,
		tariff: billing.tariff,
		pricePerLessonCents: billing.pricePerLessonCents,
		periodStart: billing.periodStart,
		periodEnd: billing.periodEnd,
	};
}

async function settleOpeningInvoiceForContext(
	stripe: Stripe,
	ctx: Pick<ScheduleContext, 'lessonAgreementId' | 'customerId' | 'defaultPaymentMethod' | 'attemptId'>,
	billing: BillingComputation,
	lessonFormOptionId: string,
	lessonFormName: string | null,
	plan: OpeningInvoicePlan,
): Promise<void> {
	if (plan.amountCents <= 0 || plan.lines.length === 0) return;

	let tuitionProductId: string | undefined;
	if (plan.kind === 'first_month') {
		const tuition = buildTuitionProductContext(billing, lessonFormOptionId, lessonFormName);
		tuitionProductId = await ensureLessonProduct(stripe, tuition.lessonFormOptionId, tuition.productName);
	}

	await issueOpeningInvoice(stripe, {
		lessonAgreementId: ctx.lessonAgreementId,
		customerId: ctx.customerId,
		defaultPaymentMethod: ctx.defaultPaymentMethod,
		plan,
		attemptId: ctx.attemptId,
		tuitionProductId,
	});
}

/**
 * Create or settle the opening invoice (catch-up or first_month) after a schedule exists.
 * Safe to call again (fills empty drafts / retries collection).
 */
export async function ensureOpeningInvoiceForAgreement(
	admin: SupabaseClient,
	stripe: Stripe,
	ctx: Pick<ScheduleContext, 'lessonAgreementId' | 'customerId' | 'defaultPaymentMethod' | 'attemptId'>,
): Promise<void> {
	const today = new Date().toISOString().slice(0, 10);
	const { billing, lessonFormOptionId, lessonFormName } = await loadBillingContext(admin, ctx.lessonAgreementId);
	const { openingPlan: plan } = resolveSchedulePhases(billing, today);
	if (!plan) return;
	await settleOpeningInvoiceForContext(stripe, ctx, billing, lessonFormOptionId, lessonFormName, plan);
}

interface RebuildResult {
	scheduleId: string;
	keptPhases: number;
	updatedPhases: number;
	/** Start-tariff monthly cents (`billing.yearly`), not necessarily the next future phase after a mid-year age switch. */
	newMonthlyCents: number;
	skipped?: 'no_future_phases';
}

function skippedRebuildResult(scheduleId: string, keptPhases: number, billing: BillingComputation): RebuildResult {
	return {
		scheduleId,
		keptPhases,
		updatedPhases: 0,
		newMonthlyCents: billing.yearly.monthlyCents,
		skipped: 'no_future_phases',
	};
}

async function loadScheduleForRebuild(
	admin: SupabaseClient,
	stripe: Stripe,
	lessonAgreementId: string,
): Promise<{ scheduleId: string; schedule: Stripe.SubscriptionSchedule }> {
	const { data: agreement } = await admin
		.from('lesson_agreements')
		.select('stripe_schedule_id')
		.eq('id', lessonAgreementId)
		.maybeSingle();
	const scheduleId = agreement?.stripe_schedule_id;
	if (!scheduleId) throw new Error('Geen schedule gekoppeld aan deze overeenkomst.');

	const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
	if (isTerminalScheduleStatus(schedule.status)) {
		throw new Error(`Schedule is ${schedule.status}; kan niet worden bijgewerkt.`);
	}
	return { scheduleId, schedule };
}

async function writeSchedulePhases(input: {
	stripe: Stripe;
	scheduleId: string;
	billing: BillingComputation;
	keptPayloads: Array<Record<string, unknown>>;
	futurePayloads: Array<Record<string, unknown>>;
}): Promise<void> {
	const phases = [...input.keptPayloads, ...input.futurePayloads];
	if (phases.length === 0) {
		throw new Error('Stripe-schema kan niet worden bijgewerkt zonder factureringsperioden.');
	}
	const agreementMetadata = buildAgreementStripeMetadata(input.billing.agreement);
	await input.stripe.subscriptionSchedules.update(input.scheduleId, {
		phases,
		proration_behavior: 'none',
		metadata: {
			...agreementMetadata,
			school_year: formatBillingSchoolYearLabel(input.billing.schoolYear.startYear),
			last_rebuild_at: new Date().toISOString(),
		},
	});
}

async function updateFutureSchedulePhases(input: {
	stripe: Stripe;
	scheduleId: string;
	billing: BillingComputation;
	tuition: {
		lessonFormOptionId: string;
		productName: string;
	};
	newPhases: BillingPhase[];
	keptPayloads: Array<Record<string, unknown>>;
	schedulePhases: Array<{ default_payment_method?: string | { id?: string } | null }>;
	alignFromIndex: number;
	futurePhases: BillingPhase[];
}): Promise<RebuildResult | null> {
	if (input.futurePhases.length === 0) return null;

	const futurePayloads = alignFuturePhasePayloads(
		await toStripePhasePayloads(
			input.stripe,
			input.futurePhases,
			input.billing.agreement,
			input.tuition,
			inheritSchedulePaymentMethod(input.keptPayloads, input.schedulePhases),
		),
		input.alignFromIndex,
		input.newPhases,
	);

	await writeSchedulePhases({
		stripe: input.stripe,
		scheduleId: input.scheduleId,
		billing: input.billing,
		keptPayloads: input.keptPayloads,
		futurePayloads,
	});

	return {
		scheduleId: input.scheduleId,
		keptPhases: input.keptPayloads.length,
		updatedPhases: futurePayloads.length,
		newMonthlyCents: input.billing.yearly.monthlyCents,
	};
}

/**
 * Recompute prices for an existing schedule and replace only the **future** phases.
 * Past and the currently-active phase are kept verbatim (they have been or are
 * being invoiced). The new tariff therefore takes effect at the next month boundary.
 */
function schedulePhaseAnchorDate(schedule: Stripe.SubscriptionSchedule): string | null {
	const startUnix = schedule.phases?.[0]?.start_date;
	if (typeof startUnix !== 'number') return null;
	return new Date(startUnix * 1000).toISOString().slice(0, 10);
}

export async function rebuildScheduleForAgreement(
	admin: SupabaseClient,
	stripe: Stripe,
	lessonAgreementId: string,
): Promise<RebuildResult> {
	const { scheduleId, schedule } = await loadScheduleForRebuild(admin, stripe, lessonAgreementId);
	const { billing, lessonFormOptionId, lessonFormName } = await loadBillingContext(
		admin,
		lessonAgreementId,
		undefined,
		schedulePhaseAnchorDate(schedule),
	);
	const newPhases = buildPhasesForBilling(billing);
	const schedulePhases = schedule.phases ?? [];
	const { keptPayloads, firstFutureIndex } = collectKeptSchedulePhases(schedulePhases, Math.floor(Date.now() / 1000));
	if (firstFutureIndex === -1) return skippedRebuildResult(scheduleId, keptPayloads.length, billing);

	const { keptForWrite, alignFromIndex, futurePhases } = planFutureScheduleRewrite({
		keptPayloads,
		schedulePhases,
		firstFutureIndex,
		newPhases,
	});
	const updated = await updateFutureSchedulePhases({
		stripe,
		scheduleId,
		billing,
		tuition: buildTuitionProductContext(billing, lessonFormOptionId, lessonFormName),
		newPhases,
		keptPayloads: keptForWrite,
		schedulePhases,
		alignFromIndex,
		futurePhases,
	});
	return updated ?? skippedRebuildResult(scheduleId, keptPayloads.length, billing);
}

type UpdateAgreementPeriodResult = {
	stripeUpdated: boolean;
	updatedPhases: number;
};

async function persistAgreementPeriodDates(
	admin: SupabaseClient,
	lessonAgreementId: string,
	patch: { start_date?: string; end_date: string | null },
): Promise<void> {
	const { error } = await admin.from('lesson_agreements').update(patch).eq('id', lessonAgreementId);
	if (error) throw new Error(error.message);
}

async function cancelUnstartedScheduleForPeriodEnd(
	admin: SupabaseClient,
	stripe: Stripe,
	input: {
		scheduleId: string;
		scheduleStatus: Stripe.SubscriptionSchedule.Status;
		lessonAgreementId: string;
		endDate: string | null;
	},
): Promise<UpdateAgreementPeriodResult> {
	await cancelScheduleIfActive(stripe, input.scheduleId, input.scheduleStatus);
	await applyCanceledScheduleLocally(admin, {
		id: input.scheduleId,
		metadata: { lesson_agreement_id: input.lessonAgreementId },
	});
	await persistAgreementPeriodDates(admin, input.lessonAgreementId, { end_date: input.endDate });
	return { stripeUpdated: true, updatedPhases: 0 };
}

async function loadBillingContextForPeriodUpdate(
	admin: SupabaseClient,
	lessonAgreementId: string,
	endDate: string | null,
	phaseAnchorDate: string | null,
): Promise<Awaited<ReturnType<typeof loadBillingContext>> | null> {
	try {
		return await loadBillingContext(admin, lessonAgreementId, endDate, phaseAnchorDate);
	} catch (error) {
		if (!isEmptyBillingWindowError(error)) throw error;
		return null;
	}
}

async function rewriteAgreementPeriodSchedule(input: {
	admin: SupabaseClient;
	stripe: Stripe;
	scheduleId: string;
	lessonAgreementId: string;
	endDate: string | null;
	loaded: Awaited<ReturnType<typeof loadBillingContext>>;
	newPhases: BillingPhase[];
	keptForWrite: Array<Record<string, unknown>>;
	alignFromIndex: number;
	futurePhases: BillingPhase[];
	schedulePhases: NonNullable<Stripe.SubscriptionSchedule['phases']>;
}): Promise<UpdateAgreementPeriodResult> {
	assertHasBillingPhases(input.newPhases.length);
	const { billing, lessonFormOptionId, lessonFormName } = input.loaded;
	const tuition = buildTuitionProductContext(billing, lessonFormOptionId, lessonFormName);
	const futurePayloads =
		input.futurePhases.length === 0
			? []
			: alignFuturePhasePayloads(
					await toStripePhasePayloads(
						input.stripe,
						input.futurePhases,
						billing.agreement,
						tuition,
						inheritSchedulePaymentMethod(input.keptForWrite, input.schedulePhases),
					),
					input.alignFromIndex,
					input.newPhases,
				);

	await writeSchedulePhases({
		stripe: input.stripe,
		scheduleId: input.scheduleId,
		billing,
		keptPayloads: input.keptForWrite,
		futurePayloads,
	});
	await persistAgreementPeriodDates(input.admin, input.lessonAgreementId, { end_date: input.endDate });
	return { stripeUpdated: true, updatedPhases: futurePayloads.length };
}

async function planAgreementPeriodStripeUpdate(input: {
	admin: SupabaseClient;
	stripe: Stripe;
	lessonAgreementId: string;
	startDate: string;
	endDate: string | null;
	agreementStartDate: string;
}) {
	const { scheduleId, schedule } = await loadScheduleForRebuild(input.admin, input.stripe, input.lessonAgreementId);
	const schedulePhases = schedule.phases ?? [];
	const { keptPayloads, firstFutureIndex } = collectKeptSchedulePhases(schedulePhases, Math.floor(Date.now() / 1000));
	const loaded = await loadBillingContextForPeriodUpdate(
		input.admin,
		input.lessonAgreementId,
		input.endDate,
		schedulePhaseAnchorDate(schedule),
	);
	const newPhases = loaded ? buildPhasesForBilling(loaded.billing) : [];
	const plan = resolveStripePeriodUpdatePlan({
		agreementStartDate: input.agreementStartDate,
		proposedStartDate: input.startDate,
		proposedEndDate: input.endDate,
		keptPayloads,
		schedulePhases,
		firstFutureIndex,
		newPhases,
	});
	return { scheduleId, schedule, schedulePhases, loaded, newPhases, plan };
}

async function updateAgreementPeriodWithStripeSchedule(
	admin: SupabaseClient,
	stripe: Stripe,
	input: {
		lessonAgreementId: string;
		startDate: string;
		endDate: string | null;
		agreementStartDate: string;
	},
): Promise<UpdateAgreementPeriodResult> {
	const { scheduleId, schedule, schedulePhases, loaded, newPhases, plan } = await planAgreementPeriodStripeUpdate({
		admin,
		stripe,
		...input,
	});
	if (plan.kind === 'cancel_unstarted_schedule') {
		return cancelUnstartedScheduleForPeriodEnd(admin, stripe, {
			scheduleId,
			scheduleStatus: schedule.status,
			lessonAgreementId: input.lessonAgreementId,
			endDate: input.endDate,
		});
	}
	if (!loaded) throw new Error(EMPTY_BILLING_WINDOW_MESSAGE);
	return rewriteAgreementPeriodSchedule({
		admin,
		stripe,
		scheduleId,
		lessonAgreementId: input.lessonAgreementId,
		endDate: input.endDate,
		loaded,
		newPhases,
		keptForWrite: plan.keptForWrite,
		alignFromIndex: plan.alignFromIndex,
		futurePhases: plan.futurePhases,
		schedulePhases,
	});
}

/**
 * Update agreement period dates. With a Stripe schedule: validate start locked + do not
 * shorten the active phase, update Stripe first, then write end_date to the DB.
 * Without a schedule: write start_date + end_date to the DB only.
 * Null end_date means open-ended (schedule continues through school-year windows).
 */
export async function updateAgreementPeriodForAgreement(
	admin: SupabaseClient,
	stripe: Stripe,
	input: { lessonAgreementId: string; startDate: string; endDate: string | null },
): Promise<UpdateAgreementPeriodResult> {
	const agreement = await loadAgreementRow(admin, input.lessonAgreementId);
	assertAgreementPeriodUpdateAllowed({
		startDate: input.startDate,
		endDate: input.endDate,
		isActive: agreement.is_active,
		commitmentEnd: agreement.commitment_end,
	});

	if (!hasStripeScheduleId(agreement.stripe_schedule_id)) {
		await persistAgreementPeriodDates(admin, input.lessonAgreementId, {
			start_date: input.startDate,
			end_date: input.endDate,
		});
		return { stripeUpdated: false, updatedPhases: 0 };
	}

	return updateAgreementPeriodWithStripeSchedule(admin, stripe, {
		lessonAgreementId: input.lessonAgreementId,
		startDate: input.startDate,
		endDate: input.endDate,
		agreementStartDate: agreement.start_date,
	});
}
