import { describe, expect, it } from 'bun:test';
import {
	assertHasBillingPhases,
	buildBillingComputationFromLoadedData,
	buildPhases,
} from '../../../supabase/functions/_shared/billing/billingHelpers';
import {
	buildCatchUpInvoicePlan,
	buildCatchUpLineItems,
	buildCatchUpProductIdempotencyKey,
	buildCatchUpProductRecoveryIdempotencyKey,
	buildOpeningFinalizeIdempotencyKey,
	buildOpeningInvoiceIdempotencyKey,
	buildOpeningInvoicePlan,
	buildOpeningLineIdempotencyKey,
	catchUpDraftNeedsLineItems,
	catchUpIdempotencyRetryDelayMs,
	catchUpInvoiceDescription,
	catchUpLineDescription,
	filterPhasesAfterCatchUpMonth,
	isStripeIdempotencyKeyInUseError,
	isStripeResourceMissingError,
	isUsableStripeProduct,
	needsCatchUpPaymentMethodUpdate,
	openingInvoiceDescription,
	pickActiveGlobalCatchUpProductId,
	pickAdoptableLegacyCatchUpProductId,
	pickReusableOpeningInvoice,
	readStripeErrorCode,
	resolveExistingCatchUpSettleKind,
	resolveSchedulePhases,
	stripeExpandableId,
} from '../../../supabase/functions/_shared/billing/catchUpInvoiceHelpers';
import { MID_YEAR_AGE_TARIFF_STUDENT } from '../../rls/seed-data-constants';

const flatAdultPhases = (periodStart: string, periodEnd: string, monthlyCents: number) =>
	buildPhases(periodStart, periodEnd, {
		youthMonthlyCents: monthlyCents,
		adultMonthlyCents: monthlyCents,
		dateOfBirth: null,
	});

const openingArgs = {
	dayOfWeek: 3,
	frequency: 'weekly' as const,
	pricePerLessonCents: 2000,
};

describe('buildCatchUpLineItems', () => {
	it('returns no lines when mandate is in the start month', () => {
		expect(
			buildCatchUpLineItems({
				startDate: '2026-10-01',
				today: '2026-10-20',
				phases: flatAdultPhases('2026-10-01', '2027-07-31', 7000),
				...openingArgs,
			}),
		).toEqual([]);
	});

	it('returns no lines when mandate is before the start month', () => {
		expect(
			buildCatchUpLineItems({
				startDate: '2026-11-15',
				today: '2026-10-21',
				phases: flatAdultPhases('2026-11-15', '2027-07-31', 7000),
				...openingArgs,
			}),
		).toEqual([]);
	});

	it('builds catch-up lines with pro-rata start month for mid-month start', () => {
		// Wednesdays in Oct 2026: 7,14,21,28 — start 2026-10-15 misses 7+14 → 2 × 2000
		expect(
			buildCatchUpLineItems({
				startDate: '2026-10-15',
				today: '2026-12-03',
				phases: flatAdultPhases('2026-10-15', '2027-07-31', 7338),
				...openingArgs,
			}),
		).toEqual([
			{ month: '2026-10', amountCents: 7338 - 4000, isProrated: true },
			{ month: '2026-11', amountCents: 7338, isProrated: false },
			{ month: '2026-12', amountCents: 7338, isProrated: false },
		]);
	});

	it('skips August and charges July at the same monthly amount', () => {
		expect(
			buildCatchUpLineItems({
				startDate: '2026-07-01',
				today: '2026-09-10',
				phases: flatAdultPhases('2026-07-01', '2026-09-30', 5000),
				...openingArgs,
			}),
		).toEqual([
			{ month: '2026-07', amountCents: 5000, isProrated: false },
			{ month: '2026-09', amountCents: 5000, isProrated: false },
		]);
		expect(
			buildCatchUpLineItems({
				startDate: '2027-06-01',
				today: '2027-07-20',
				phases: flatAdultPhases('2026-09-01', '2027-07-31', 1000),
				...openingArgs,
			}),
		).toEqual([
			{ month: '2027-06', amountCents: 1000, isProrated: false },
			{ month: '2027-07', amountCents: 1000, isProrated: false },
		]);
	});

	it('uses youth then adult amounts across a mid-year birthday switch', () => {
		const phases = buildPhases('2026-09-01', '2027-07-31', {
			youthMonthlyCents: 7000,
			adultMonthlyCents: 9000,
			dateOfBirth: MID_YEAR_AGE_TARIFF_STUDENT.DATE_OF_BIRTH,
		});
		expect(
			buildCatchUpLineItems({
				startDate: '2026-09-01',
				today: '2027-04-05',
				phases,
				...openingArgs,
			}),
		).toEqual([
			{ month: '2026-09', amountCents: 7000, isProrated: false },
			{ month: '2026-10', amountCents: 7000, isProrated: false },
			{ month: '2026-11', amountCents: 7000, isProrated: false },
			{ month: '2026-12', amountCents: 7000, isProrated: false },
			{ month: '2027-01', amountCents: 7000, isProrated: false },
			{ month: '2027-02', amountCents: 7000, isProrated: false },
			{ month: '2027-03', amountCents: 9000, isProrated: false },
			{ month: '2027-04', amountCents: 9000, isProrated: false },
		]);
	});
});

describe('buildCatchUpInvoicePlan', () => {
	it('returns null when mandate is in the start month', () => {
		expect(
			buildCatchUpInvoicePlan({
				startDate: '2026-10-01',
				today: '2026-10-20',
				phases: flatAdultPhases('2026-10-01', '2027-07-31', 7000),
				...openingArgs,
			}),
		).toBeNull();
	});

	it('sums pro-rata start month plus full later months', () => {
		const plan = buildCatchUpInvoicePlan({
			startDate: '2026-10-15',
			today: '2026-12-03',
			phases: flatAdultPhases('2026-10-15', '2027-07-31', 7338),
			...openingArgs,
		});
		expect(plan).toMatchObject({
			kind: 'catch_up',
			fromMonth: '2026-10',
			toMonth: '2026-12',
			amountCents: 7338 - 4000 + 7338 + 7338,
			proRata: true,
			missedLessons: 2,
		});
		expect(plan?.lines).toEqual([
			{ month: '2026-10', amountCents: 3338, isProrated: true },
			{ month: '2026-11', amountCents: 7338, isProrated: false },
			{ month: '2026-12', amountCents: 7338, isProrated: false },
		]);
	});
});

describe('filterPhasesAfterCatchUpMonth', () => {
	it('drops phases covered by the catch-up invoice', () => {
		const phases = flatAdultPhases('2026-09-01', '2027-07-31', 1000);
		const remaining = filterPhasesAfterCatchUpMonth(phases, '2026-12');
		expect(remaining.map((phase) => phase.label)).toEqual([
			'2027-01',
			'2027-02',
			'2027-03',
			'2027-04',
			'2027-05',
			'2027-06',
			'2027-07',
		]);
	});
});

describe('catch-up descriptions and idempotency keys', () => {
	it('formats Dutch descriptions', () => {
		expect(catchUpLineDescription('2026-10')).toBe('Lesgeld 10-2026');
		expect(catchUpLineDescription('2026-10', true)).toBe('Lesgeld 10-2026 (naar rato)');
		expect(catchUpInvoiceDescription('2026-10', '2026-12')).toBe('Lesgeld 10-2026 t/m 12-2026 (inhaalfactuur)');
	});

	it('builds attempt-scoped opening invoice idempotency keys', () => {
		expect(buildOpeningInvoiceIdempotencyKey('catch_up', 'a1', '2026-10', '2026-12', 'seti_1')).toBe(
			'mcp_catchup_invoice_a1_2026-10_2026-12_seti_1',
		);
		expect(buildOpeningFinalizeIdempotencyKey('catch_up', 'a1', '2026-10', '2026-12', 'seti_1')).toBe(
			'mcp_catchup_invoice_a1_2026-10_2026-12_seti_1_finalize',
		);
		expect(buildOpeningLineIdempotencyKey('catch_up', 'a1', '2026-10', '2026-12', '2026-11', 'seti_1')).toBe(
			'mcp_catchup_invoice_a1_2026-10_2026-12_seti_1_item_2026-11',
		);
		expect(buildOpeningInvoiceIdempotencyKey('first_month', 'a1', '2026-10', '2026-10', 'seti_1')).toBe(
			'mcp_first_month_invoice_a1_2026-10_seti_1',
		);
		expect(buildOpeningFinalizeIdempotencyKey('first_month', 'a1', '2026-10', '2026-10', 'seti_1')).toBe(
			'mcp_first_month_invoice_a1_2026-10_seti_1_finalize',
		);
		expect(buildCatchUpProductIdempotencyKey()).toBe('mcp_catchup_product_global');
		expect(buildCatchUpProductRecoveryIdempotencyKey('nonce-1')).toBe(
			'mcp_catchup_product_global_recreate_nonce-1',
		);
	});

	it('classifies Stripe error codes and usable catalog products', () => {
		expect(readStripeErrorCode({ code: 'resource_missing' })).toBe('resource_missing');
		expect(readStripeErrorCode({ raw: { code: 'idempotency_key_in_use' } })).toBe('idempotency_key_in_use');
		expect(readStripeErrorCode(null)).toBeNull();
		expect(isStripeResourceMissingError({ code: 'resource_missing' })).toBe(true);
		expect(isStripeIdempotencyKeyInUseError({ code: 'idempotency_key_in_use' })).toBe(true);
		expect(isUsableStripeProduct({ id: 'prod_1', active: true })).toBe(true);
		expect(isUsableStripeProduct({ id: 'prod_1', deleted: true })).toBe(false);
		expect(isUsableStripeProduct({ id: 'prod_1', active: false })).toBe(false);
		expect(isUsableStripeProduct({ id: '' })).toBe(false);
	});

	it('computes catch-up idempotency retry delay only while the key is still in use', () => {
		expect(catchUpIdempotencyRetryDelayMs({ code: 'resource_missing' }, 1, 4, 250)).toBeNull();
		expect(catchUpIdempotencyRetryDelayMs({ code: 'idempotency_key_in_use' }, 4, 4, 250)).toBeNull();
		expect(catchUpIdempotencyRetryDelayMs({ code: 'idempotency_key_in_use' }, 2, 4, 250)).toBe(500);
	});

	it('picks only an active global catch-up product', () => {
		expect(
			pickActiveGlobalCatchUpProductId([
				{
					id: 'prod_legacy',
					active: true,
					metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' },
				},
				{
					id: 'prod_inactive',
					active: false,
					metadata: { kind: 'catch_up', scope: 'global' },
				},
				{
					id: 'prod_global',
					active: true,
					metadata: { kind: 'catch_up', scope: 'global' },
				},
			]),
		).toBe('prod_global');
		expect(
			pickActiveGlobalCatchUpProductId([{ id: 'prod_legacy', active: true, metadata: { kind: 'catch_up' } }]),
		).toBeNull();
	});

	it('adopts active catch-up products not pinned to one agreement', () => {
		expect(
			pickAdoptableLegacyCatchUpProductId([
				{
					id: 'prod_inactive',
					active: false,
					metadata: { kind: 'catch_up' },
				},
				{
					id: 'prod_agreement',
					active: true,
					metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' },
				},
				{
					id: 'prod_shared',
					active: true,
					metadata: { kind: 'catch_up' },
				},
			]),
		).toBe('prod_shared');
		expect(
			pickAdoptableLegacyCatchUpProductId([
				{
					id: 'prod_other',
					active: true,
					metadata: { kind: 'tuition' },
				},
			]),
		).toBeNull();
	});

	it('adds catch-up lines only for empty draft invoices', () => {
		expect(catchUpDraftNeedsLineItems({ status: 'draft', lines: { data: [] } })).toBe(true);
		expect(catchUpDraftNeedsLineItems({ status: 'draft', lines: { data: [{ id: 'il_1' }] } })).toBe(false);
		expect(catchUpDraftNeedsLineItems({ status: 'open', lines: { data: [] } })).toBe(false);
		expect(catchUpDraftNeedsLineItems({ status: 'draft' })).toBe(true);
	});
});

describe('pickReusableOpeningInvoice', () => {
	it('returns the newest reusable catch-up for the agreement', () => {
		expect(
			pickReusableOpeningInvoice(
				[
					{
						id: 'in_other',
						status: 'paid',
						metadata: { kind: 'catch_up', lesson_agreement_id: 'other' },
					},
					{
						id: 'in_open',
						status: 'open',
						metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' },
					},
					{
						id: 'in_paid_older',
						status: 'paid',
						metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' },
					},
				],
				'a1',
				'catch_up',
			)?.id,
		).toBe('in_open');
	});

	it('ignores voided catch-ups so a fresh invoice can be created', () => {
		expect(
			pickReusableOpeningInvoice(
				[
					{
						id: 'in_void',
						status: 'void',
						metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' },
					},
					{
						id: 'in_sub',
						status: 'paid',
						metadata: { kind: 'subscription', lesson_agreement_id: 'a1' },
					},
				],
				'a1',
				'catch_up',
			),
		).toBeNull();
	});

	it('reuses draft and paid catch-ups for the same agreement', () => {
		expect(
			pickReusableOpeningInvoice(
				[{ id: 'in_draft', status: 'draft', metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' } }],
				'a1',
				'catch_up',
			)?.id,
		).toBe('in_draft');
		expect(
			pickReusableOpeningInvoice(
				[{ id: 'in_paid', status: 'paid', metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' } }],
				'a1',
				'catch_up',
			)?.id,
		).toBe('in_paid');
	});

	it('does not cross-reuse first_month and catch_up invoices', () => {
		const invoices = [
			{
				id: 'in_first',
				status: 'open' as const,
				metadata: { kind: 'first_month', lesson_agreement_id: 'a1' },
			},
			{
				id: 'in_catch',
				status: 'open' as const,
				metadata: { kind: 'catch_up', lesson_agreement_id: 'a1' },
			},
		];
		expect(pickReusableOpeningInvoice(invoices, 'a1', 'first_month')?.id).toBe('in_first');
		expect(pickReusableOpeningInvoice(invoices, 'a1', 'catch_up')?.id).toBe('in_catch');
	});

	it('describes first_month opening invoices with pro-rata copy', () => {
		const plan = buildOpeningInvoicePlan({
			startDate: '2026-10-21',
			today: '2026-10-25',
			phases: flatAdultPhases('2026-10-05', '2027-07-31', 8000),
			dayOfWeek: 3,
			frequency: 'weekly',
			pricePerLessonCents: 2000,
		});
		expect(plan).toMatchObject({
			kind: 'first_month',
			fromMonth: '2026-10',
			toMonth: '2026-10',
			proRata: true,
		});
		expect(
			openingInvoiceDescription({
				kind: 'first_month',
				lines: [{ month: '2026-10', amountCents: 4000, isProrated: true }],
				fromMonth: '2026-10',
				toMonth: '2026-10',
				amountCents: 4000,
				proRata: true,
				proRataCents: 4000,
				missedLessons: 2,
				scheduleExcludeThroughMonth: '2026-10',
			}),
		).toBe('Lesgeld 10-2026 (naar rato)');
	});
});

describe('catch-up settle helpers', () => {
	it('reads expandable Stripe ids', () => {
		expect(stripeExpandableId(null)).toBeNull();
		expect(stripeExpandableId(undefined)).toBeNull();
		expect(stripeExpandableId('pm_1')).toBe('pm_1');
		expect(stripeExpandableId({ id: 'pm_2' })).toBe('pm_2');
	});

	it('updates payment method only when a different id is provided', () => {
		expect(needsCatchUpPaymentMethodUpdate(null, undefined)).toBe(false);
		expect(needsCatchUpPaymentMethodUpdate('pm_1', undefined)).toBe(false);
		expect(needsCatchUpPaymentMethodUpdate('pm_1', 'pm_1')).toBe(false);
		expect(needsCatchUpPaymentMethodUpdate('pm_1', 'pm_2')).toBe(true);
		expect(needsCatchUpPaymentMethodUpdate(null, 'pm_2')).toBe(true);
	});

	it('routes existing catch-up settle by invoice status', () => {
		expect(resolveExistingCatchUpSettleKind('paid')).toBe('done');
		expect(resolveExistingCatchUpSettleKind('void')).toBe('done');
		expect(resolveExistingCatchUpSettleKind('open')).toBe('pay_open');
		expect(resolveExistingCatchUpSettleKind('draft')).toBe('finalize_draft');
	});
});

describe('opening / catch-up plans with pro-rata', () => {
	const WEDNESDAY = 3;
	const MONTHLY = 8000;
	const PRICE = 2000;
	const weeklyStarts = {
		week1: '2026-10-05',
		week2: '2026-10-14',
		week3: '2026-10-21',
		week4: '2026-10-28',
	} as const;

	const phases = buildPhases('2026-10-05', '2027-07-31', {
		youthMonthlyCents: MONTHLY,
		adultMonthlyCents: MONTHLY,
		dateOfBirth: null,
	});

	const baseInput = {
		phases,
		dayOfWeek: WEDNESDAY,
		frequency: 'weekly' as const,
		pricePerLessonCents: PRICE,
	};

	it('first_month for mid-month start when mandate is in the start month', () => {
		const plan = buildOpeningInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week3,
			today: '2026-10-25',
		});
		expect(plan).toMatchObject({
			kind: 'first_month',
			proRata: true,
			missedLessons: 2,
			amountCents: MONTHLY - 2 * PRICE,
			scheduleExcludeThroughMonth: '2026-10',
			lines: [{ month: '2026-10', amountCents: MONTHLY - 2 * PRICE, isProrated: true }],
		});
	});

	it('first_month when mandate is before the start month', () => {
		const plan = buildOpeningInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week2,
			today: '2026-09-20',
		});
		expect(plan?.kind).toBe('first_month');
		expect(plan?.scheduleExcludeThroughMonth).toBe('2026-10');
	});

	it('catch-up week 1: zero missed lessons keeps full start month', () => {
		const plan = buildCatchUpInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week1,
			today: '2026-12-03',
		});
		expect(plan?.lines[0]).toEqual({
			month: '2026-10',
			amountCents: MONTHLY,
			isProrated: false,
		});
		expect(plan?.amountCents).toBe(3 * MONTHLY);
	});

	it('catch-up week 2: start month prorated, later months full', () => {
		const plan = buildCatchUpInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week2,
			today: '2026-12-03',
		});
		expect(plan?.lines[0]).toEqual({
			month: '2026-10',
			amountCents: MONTHLY - PRICE,
			isProrated: true,
		});
		expect(plan?.lines.slice(1)).toEqual([
			{ month: '2026-11', amountCents: MONTHLY, isProrated: false },
			{ month: '2026-12', amountCents: MONTHLY, isProrated: false },
		]);
		expect(plan?.amountCents).toBe(MONTHLY - PRICE + 2 * MONTHLY);
		expect(catchUpLineDescription('2026-10', true)).toBe('Lesgeld 10-2026 (naar rato)');
	});

	it('catch-up week 3: two missed weekly lessons on start month', () => {
		const plan = buildCatchUpInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week3,
			today: '2026-12-03',
		});
		expect(plan?.lines[0]?.amountCents).toBe(MONTHLY - 2 * PRICE);
		expect(plan?.amountCents).toBe(MONTHLY - 2 * PRICE + 2 * MONTHLY);
	});

	it('catch-up week 4: three missed weekly lessons on start month', () => {
		const plan = buildCatchUpInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week4,
			today: '2026-12-03',
		});
		expect(plan?.lines[0]?.amountCents).toBe(MONTHLY - 3 * PRICE);
		expect(plan?.amountCents).toBe(MONTHLY - 3 * PRICE + 2 * MONTHLY);
	});

	it('catch-up biweekly week 4: two missed lessons then full months', () => {
		const plan = buildCatchUpInvoicePlan({
			...baseInput,
			frequency: 'biweekly',
			startDate: weeklyStarts.week4,
			today: '2026-12-03',
		});
		expect(plan?.lines[0]).toEqual({
			month: '2026-10',
			amountCents: MONTHLY - 2 * PRICE,
			isProrated: true,
		});
		expect(plan?.amountCents).toBe(MONTHLY - 2 * PRICE + 2 * MONTHLY);
	});

	it('omits €0 catch-up start line and shifts fromMonth', () => {
		const plan = buildCatchUpInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week4,
			today: '2026-12-03',
			pricePerLessonCents: 5000,
		});
		expect(plan?.lines[0]?.month).toBe('2026-11');
		expect(plan?.fromMonth).toBe('2026-11');
		expect(plan?.toMonth).toBe('2026-12');
		expect(plan?.lines).toHaveLength(2);
		expect(plan?.proRata).toBe(true);
		expect(plan?.proRataCents).toBe(0);
		expect(plan?.scheduleExcludeThroughMonth).toBe('2026-12');
	});

	it('€0 first_month still excludes start month from schedule with empty lines', () => {
		const plan = buildOpeningInvoicePlan({
			...baseInput,
			startDate: weeklyStarts.week4,
			today: '2026-10-30',
			pricePerLessonCents: 5000,
		});
		expect(plan).toMatchObject({
			kind: 'first_month',
			amountCents: 0,
			lines: [],
			proRata: true,
			proRataCents: 0,
			scheduleExcludeThroughMonth: '2026-10',
		});
	});

	it('August start yields no opening; September catch-up is not prorated by August', () => {
		const syPhases = buildPhases('2026-09-01', '2027-07-31', {
			youthMonthlyCents: MONTHLY,
			adultMonthlyCents: MONTHLY,
			dateOfBirth: null,
		});
		expect(
			buildOpeningInvoicePlan({
				...baseInput,
				phases: syPhases,
				startDate: '2026-08-15',
				today: '2026-08-20',
			}),
		).toBeNull();
		const catchUp = buildCatchUpInvoicePlan({
			...baseInput,
			phases: syPhases,
			startDate: '2026-08-15',
			today: '2026-10-05',
		});
		expect(catchUp?.lines[0]).toEqual({
			month: '2026-09',
			amountCents: MONTHLY,
			isProrated: false,
		});
		expect(catchUp?.proRata).toBe(false);
	});
});

describe('resolveSchedulePhases open-ended July and closed empty', () => {
	const option = {
		price_per_lesson_youth_cents: 2000,
		price_per_lesson_adult_cents: 2500,
	};

	it('open-ended July extends into next school year after opening exclude', () => {
		const billing = buildBillingComputationFromLoadedData({
			agreement: {
				id: 'a1',
				student_user_id: 's1',
				lesson_type_id: 'lt1',
				frequency: 'weekly',
				duration_minutes: 30,
				day_of_week: 3,
				// Mid-July → first_month pro-rata excludes July (only remaining SY month).
				start_date: '2027-07-21',
				end_date: null,
				is_active: true,
			},
			option,
			dateOfBirth: '2010-01-01',
			today: '2027-07-25',
		});
		const { phases, openingPlan } = resolveSchedulePhases(billing, '2027-07-25');
		expect(openingPlan?.kind).toBe('first_month');
		expect(openingPlan?.scheduleExcludeThroughMonth).toBe('2027-07');
		expect(phases[0]?.label).toBe('2027-09');
		expect(phases[phases.length - 1]?.label).toBe('2028-07');
	});

	it('closed-end empty remaining phases fail assertHasBillingPhases before Stripe', () => {
		const billing = buildBillingComputationFromLoadedData({
			agreement: {
				id: 'a1',
				student_user_id: 's1',
				lesson_type_id: 'lt1',
				frequency: 'weekly',
				duration_minutes: 30,
				day_of_week: 3,
				start_date: '2026-10-15',
				end_date: '2026-10-31',
				is_active: true,
			},
			option,
			dateOfBirth: '2010-01-01',
			today: '2026-10-20',
		});
		const { phases } = resolveSchedulePhases(billing, '2026-10-20');
		expect(phases).toEqual([]);
		expect(() => assertHasBillingPhases(phases.length)).toThrow('Geen betaalmaanden te plannen.');
	});
});
