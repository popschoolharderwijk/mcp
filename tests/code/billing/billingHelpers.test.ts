import { describe, expect, it } from 'bun:test';
import {
	adultTariffStartMonth,
	assembleBillingContextFromLoadedRows,
	assertHasBillingPhases,
	assertPositiveYearlyCents,
	buildBillingComputationFromLoadedData,
	buildLessonPhasePriceIdempotencyKey,
	buildLessonPhasePriceRecoveryIdempotencyKey,
	buildLessonProductIdempotencyKey,
	buildLessonProductRecoveryIdempotencyKey,
	buildLessonTypeOptionProductSearchQuery,
	buildPhases,
	buildSetupScheduleIdempotencyKey,
	buildStripeTuitionProductName,
	calculateYearly,
	clampToSchoolYear,
	EMPTY_BILLING_WINDOW_MESSAGE,
	getOccurrenceDates,
	getSchoolYearForDateString,
	isEmptyBillingWindowError,
	isTerminalScheduleStatus,
	nextSchoolYearWindow,
	pickAgeTariffForBillingMonth,
	pickPriceCentsForTariff,
	pickSharedRecurringMonthlyPriceId,
	resolveBillingReferenceDate,
	resolveBillingSettingsFromAppRows,
	resolveSchoolYearConfig,
	resolveStartMonthProRata,
	resolveStripeSubscriptionId,
	resolveVatAgeThresholdYears,
} from '../../../supabase/functions/_shared/billing/billingHelpers';
import { MID_YEAR_AGE_TARIFF_STUDENT } from '../../rls/seed-data-constants';

const flatYouth = {
	youthMonthlyCents: 1000,
	adultMonthlyCents: 1000,
	dateOfBirth: '2010-01-01' as string | null,
};

describe('getSchoolYearForDateString', () => {
	it('places September in the new school year', () => {
		const sy = getSchoolYearForDateString('2026-09-15');
		expect(sy.startYear).toBe(2026);
		expect(sy.start).toBe('2026-09-01');
		expect(sy.end).toBe('2027-07-31');
	});

	it('places March in the previous start year', () => {
		expect(getSchoolYearForDateString('2026-03-10').startYear).toBe(2025);
	});
});

describe('clampToSchoolYear', () => {
	it('narrows to the agreement window', () => {
		const sy = getSchoolYearForDateString('2026-09-15');
		expect(clampToSchoolYear(sy, '2026-10-01', '2027-05-31')).toEqual({
			start: '2026-10-01',
			end: '2027-05-31',
		});
	});

	it('returns null when start is after end', () => {
		const sy = getSchoolYearForDateString('2026-09-15');
		expect(clampToSchoolYear(sy, '2027-08-01', null)).toBeNull();
	});
});

describe('getOccurrenceDates', () => {
	it('aligns weekly occurrences to day of week', () => {
		const dates = getOccurrenceDates(3, '2026-09-01', '2026-09-30', 'weekly');
		expect(dates[0]).toBe('2026-09-02');
		expect(dates).toHaveLength(5);
	});

	it('steps daily and monthly frequencies', () => {
		expect(getOccurrenceDates(1, '2026-09-01', '2026-09-03', 'daily')).toEqual([
			'2026-09-01',
			'2026-09-02',
			'2026-09-03',
		]);
		expect(getOccurrenceDates(1, '2026-09-15', '2026-11-15', 'monthly')).toEqual([
			'2026-09-15',
			'2026-10-15',
			'2026-11-15',
		]);
	});

	it('steps biweekly frequencies', () => {
		expect(getOccurrenceDates(3, '2026-09-01', '2026-09-30', 'biweekly')[0]).toBe('2026-09-02');
	});
});

describe('resolveSchoolYearConfig', () => {
	it('reads valid school year JSON and falls back on invalid shapes', () => {
		expect(resolveSchoolYearConfig({ start_month: 9, end_month: 6, lesson_weeks: 38 })).toEqual({
			bounds: { start_month: 9, end_month: 6 },
			lessonWeeks: 38,
		});
		expect(resolveSchoolYearConfig({ start_month: 9, end_month: 7 })).toEqual({
			bounds: { start_month: 9, end_month: 7 },
			lessonWeeks: 40,
		});
	});
});

describe('calculateYearly', () => {
	it('uses lesson weeks for weekly and biweekly tariffs', () => {
		const weekly = calculateYearly({
			frequency: 'weekly',
			pricePerLessonCents: 2000,
			lessonWeeks: 40,
		});
		const biweekly = calculateYearly({
			frequency: 'biweekly',
			pricePerLessonCents: 2000,
			lessonWeeks: 40,
		});
		expect(weekly).toEqual({ lessonsCount: 40, yearlyCents: 80000, monthlyCents: 7272 });
		expect(biweekly).toEqual({ lessonsCount: 20, yearlyCents: 40000, monthlyCents: 3636 });
	});
});

describe('adultTariffStartMonth', () => {
	it('starts adult on the 1st of the month after the 21st birthday', () => {
		expect(adultTariffStartMonth('2005-03-14')).toBe('2026-04-01');
		expect(adultTariffStartMonth('2005-03-01')).toBe('2026-04-01');
		expect(adultTariffStartMonth('2005-12-15')).toBe('2027-01-01');
	});

	it('keeps leap-day birthdays aligned with Postgres month arithmetic', () => {
		expect(adultTariffStartMonth('2004-02-29')).toBe('2025-03-01');
	});

	it('returns null without a date of birth', () => {
		expect(adultTariffStartMonth(null)).toBeNull();
	});
});

describe('pickAgeTariffForBillingMonth', () => {
	it('uses the first of the month after the Nth birthday', () => {
		expect(pickAgeTariffForBillingMonth('2005-03-14', '2026-03-01')).toBe('youth');
		expect(pickAgeTariffForBillingMonth('2005-03-14', '2026-04-01')).toBe('adult');
		expect(pickAgeTariffForBillingMonth('2005-03-01', '2026-03-01')).toBe('youth');
		expect(pickAgeTariffForBillingMonth(null, '2026-09-01')).toBe('adult');
	});
});

describe('resolveVatAgeThresholdYears', () => {
	it('reads a valid vat setting and falls back otherwise', () => {
		expect(resolveVatAgeThresholdYears({ age_threshold_years: 18, standard_rate_percent: 21 })).toBe(18);
		expect(resolveVatAgeThresholdYears({ age_threshold_years: 0 })).toBe(21);
		expect(resolveVatAgeThresholdYears(null)).toBe(21);
	});
});

describe('resolveBillingSettingsFromAppRows', () => {
	it('reads school year and vat rows together', () => {
		expect(
			resolveBillingSettingsFromAppRows([
				{ key: 'school_year', value: { start_month: 9, end_month: 6, lesson_weeks: 38 } },
				{ key: 'vat', value: { age_threshold_years: 18, standard_rate_percent: 21 } },
			]),
		).toEqual({
			schoolYearBounds: { start_month: 9, end_month: 6 },
			lessonWeeks: 38,
			ageThresholdYears: 18,
		});
	});

	it('falls back to bootstrap defaults for missing rows', () => {
		expect(resolveBillingSettingsFromAppRows(null)).toEqual({
			schoolYearBounds: { start_month: 9, end_month: 7 },
			lessonWeeks: 40,
			ageThresholdYears: 21,
		});
	});
});

describe('buildPhases', () => {
	it('builds eleven billing months with a flat monthly amount', () => {
		const phases = buildPhases('2026-09-01', '2027-07-31', flatYouth);
		expect(phases).toHaveLength(11);
		expect(phases.map((phase) => phase.amountCents)).toEqual([
			1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000,
		]);
		expect(phases.map((phase) => phase.tariff)).toEqual([
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
			'youth',
		]);
		expect(phases.map((phase) => phase.label)).toEqual([
			'2026-09',
			'2026-10',
			'2026-11',
			'2026-12',
			'2027-01',
			'2027-02',
			'2027-03',
			'2027-04',
			'2027-05',
			'2027-06',
			'2027-07',
		]);
	});

	it('switches to adult monthly amount from the month after the birthday', () => {
		const phases = buildPhases('2026-09-01', '2027-07-31', {
			youthMonthlyCents: 7000,
			adultMonthlyCents: 9000,
			dateOfBirth: MID_YEAR_AGE_TARIFF_STUDENT.DATE_OF_BIRTH,
		});
		expect(phases.find((phase) => phase.label === '2027-02')?.amountCents).toBe(7000);
		expect(phases.find((phase) => phase.label === '2027-02')?.tariff).toBe('youth');
		expect(phases.find((phase) => phase.label === '2027-03')?.amountCents).toBe(9000);
		expect(phases.find((phase) => phase.label === '2027-03')?.tariff).toBe('adult');
	});

	it('keeps September youth when the Nth birthday falls in the start month', () => {
		const phases = buildPhases('2026-09-15', '2027-07-31', {
			youthMonthlyCents: 7000,
			adultMonthlyCents: 9000,
			dateOfBirth: '2005-09-05',
		});
		expect(phases[0]).toEqual(expect.objectContaining({ label: '2026-09', amountCents: 7000, tariff: 'youth' }));
		expect(phases.find((phase) => phase.label === '2026-10')?.tariff).toBe('adult');
	});

	it('throws when an adult phase is required but adult cents are missing', () => {
		expect(() =>
			buildPhases('2026-09-01', '2027-07-31', {
				youthMonthlyCents: 7000,
				adultMonthlyCents: null,
				dateOfBirth: MID_YEAR_AGE_TARIFF_STUDENT.DATE_OF_BIRTH,
			}),
		).toThrow('Geen prijs ingesteld voor tarief adult');
	});

	it('allows null youth cents when every billing month is already adult', () => {
		const phases = buildPhases('2026-09-01', '2027-07-31', {
			youthMonthlyCents: null,
			adultMonthlyCents: 9000,
			dateOfBirth: '2000-01-15',
		});
		expect(phases).toHaveLength(11);
		expect(phases.every((phase) => phase.tariff === 'adult')).toBe(true);
		expect(phases.every((phase) => phase.amountCents === 9000)).toBe(true);
	});

	it('skips non-billing months from configured school-year bounds', () => {
		const phases = buildPhases('2026-09-01', '2027-08-31', flatYouth, { start_month: 9, end_month: 6 });
		expect(phases.map((phase) => phase.label)).toEqual([
			'2026-09',
			'2026-10',
			'2026-11',
			'2026-12',
			'2027-01',
			'2027-02',
			'2027-03',
			'2027-04',
			'2027-05',
			'2027-06',
		]);
	});
});

describe('billing pure helpers', () => {
	it('resolves reference dates, prices, and stripe ids', () => {
		expect(resolveBillingReferenceDate('2026-10-01', '2026-09-01')).toBe('2026-10-01');
		expect(resolveBillingReferenceDate('2026-08-01', '2026-09-01')).toBe('2026-09-01');
		expect(
			pickPriceCentsForTariff(
				{ price_per_lesson_youth_cents: 1900, price_per_lesson_adult_cents: 2400 },
				'youth',
			),
		).toBe(1900);
		expect(
			pickPriceCentsForTariff(
				{ price_per_lesson_youth_cents: 1900, price_per_lesson_adult_cents: 2400 },
				'adult',
			),
		).toBe(2400);
		expect(resolveStripeSubscriptionId('sub_1')).toBe('sub_1');
		expect(resolveStripeSubscriptionId({ id: 'sub_2' })).toBe('sub_2');
		expect(resolveStripeSubscriptionId(null)).toBeNull();
	});

	it('asserts yearly cents and phase counts', () => {
		expect(() => assertPositiveYearlyCents(0)).toThrow('Geen lessen in dit schooljaar');
		expect(() => assertPositiveYearlyCents(100)).not.toThrow();
		expect(() => assertHasBillingPhases(0)).toThrow('Geen betaalmaanden');
		expect(() => assertHasBillingPhases(1)).not.toThrow();
	});

	it('detects terminal schedule statuses', () => {
		expect(isTerminalScheduleStatus('canceled')).toBe(true);
		expect(isTerminalScheduleStatus('completed')).toBe(true);
		expect(isTerminalScheduleStatus('released')).toBe(true);
		expect(isTerminalScheduleStatus('active')).toBe(false);
	});

	it('builds setup schedule and shared catalog idempotency keys', () => {
		const agreementId = 'b71a9af2-a151-4d42-adf2-3dae0db53ff0';
		const attemptId = 'seti_1UaCGS8GrwT7wj0BChaoxfVI';
		const optionId = 'opt-gitaar-30-weekly';
		expect(buildSetupScheduleIdempotencyKey(agreementId, attemptId)).toBe(
			`mcp_setup_schedule_${agreementId}_${attemptId}`,
		);
		expect(buildLessonProductIdempotencyKey(optionId)).toBe(`mcp_lesson_product_${optionId}`);
		expect(buildLessonProductRecoveryIdempotencyKey(optionId, 'nonce-1')).toBe(
			`mcp_lesson_product_${optionId}_recreate_nonce-1`,
		);
		expect(buildLessonPhasePriceIdempotencyKey(optionId, 7338)).toBe(`mcp_lesson_price_${optionId}_7338`);
		expect(buildLessonPhasePriceRecoveryIdempotencyKey(optionId, 7338, 'nonce-2')).toBe(
			`mcp_lesson_price_${optionId}_7338_recreate_nonce-2`,
		);
		expect(buildLessonTypeOptionProductSearchQuery(optionId)).toBe(
			`metadata['lesson_type_option_id']:'${optionId}'`,
		);
	});
});

describe('buildBillingComputationFromLoadedData', () => {
	const baseAgreement = {
		id: 'agr-1',
		student_user_id: 'stu-1',
		lesson_type_id: 'lt-1',
		frequency: 'weekly' as const,
		duration_minutes: 45,
		day_of_week: 3,
		start_date: '2026-09-01',
		end_date: null,
		is_active: true,
	};

	it('builds a computation for an active agreement', () => {
		const result = buildBillingComputationFromLoadedData({
			agreement: baseAgreement,
			option: { price_per_lesson_youth_cents: 2000, price_per_lesson_adult_cents: 2500 },
			dateOfBirth: '2010-01-01',
			today: '2026-09-15',
		});
		expect(result.tariff).toBe('youth');
		expect(result.pricePerLessonCents).toBe(2000);
		expect(result.periodStart).toBe('2026-09-01');
		expect(result.yearly).toEqual({ lessonsCount: 40, yearlyCents: 80000, monthlyCents: 7272 });
		expect(result.youthMonthlyCents).toBe(7272);
	});

	it('uses first-phase tariff when birthday falls in the start month', () => {
		const result = buildBillingComputationFromLoadedData({
			agreement: { ...baseAgreement, start_date: '2026-09-15' },
			option: { price_per_lesson_youth_cents: 2000, price_per_lesson_adult_cents: 2500 },
			dateOfBirth: '2005-09-05',
			today: '2026-09-15',
		});
		expect(result.tariff).toBe('youth');
		expect(result.pricePerLessonCents).toBe(2000);
		expect(result.periodStart).toBe('2026-09-15');
	});

	it('rejects inactive agreements and missing prices', () => {
		expect(() =>
			buildBillingComputationFromLoadedData({
				agreement: { ...baseAgreement, is_active: false },
				option: { price_per_lesson_youth_cents: 2000, price_per_lesson_adult_cents: 2500 },
				dateOfBirth: null,
				today: '2026-09-15',
			}),
		).toThrow('niet actief');

		expect(() =>
			buildBillingComputationFromLoadedData({
				agreement: baseAgreement,
				option: { price_per_lesson_youth_cents: null, price_per_lesson_adult_cents: null },
				dateOfBirth: null,
				today: '2026-09-15',
			}),
		).toThrow('Geen prijs ingesteld');
	});

	it('rejects agreements with no school-year overlap', () => {
		expect(() =>
			buildBillingComputationFromLoadedData({
				agreement: { ...baseAgreement, start_date: '2030-08-01', end_date: '2030-08-15' },
				option: { price_per_lesson_youth_cents: 2000, price_per_lesson_adult_cents: 2500 },
				dateOfBirth: null,
				today: '2026-09-15',
			}),
		).toThrow('Geen lesperiode');
	});
});

describe('assembleBillingContextFromLoadedRows', () => {
	const baseAgreement = {
		id: 'agr-1',
		student_user_id: 'stu-1',
		lesson_type_id: 'lt-1',
		frequency: 'weekly' as const,
		duration_minutes: 45,
		day_of_week: 3,
		start_date: '2026-09-01',
		end_date: null,
		is_active: true,
	};

	it('maps option id and trims lesson type name from loaded rows', () => {
		const result = assembleBillingContextFromLoadedRows({
			agreement: baseAgreement,
			option: {
				id: 'opt-1',
				price_per_lesson_youth_cents: 2000,
				price_per_lesson_adult_cents: 2500,
			},
			student: { date_of_birth: '2010-01-01' },
			lessonType: { name: '  Piano  ' },
			today: '2026-09-15',
		});
		expect(result.lessonTypeOptionId).toBe('opt-1');
		expect(result.lessonTypeName).toBe('Piano');
		expect(result.billing.tariff).toBe('youth');
		expect(result.billing.pricePerLessonCents).toBe(2000);
	});

	it('treats missing student and blank lesson type as nulls', () => {
		const result = assembleBillingContextFromLoadedRows({
			agreement: baseAgreement,
			option: {
				id: 'opt-2',
				price_per_lesson_youth_cents: 2000,
				price_per_lesson_adult_cents: 2500,
			},
			student: undefined,
			lessonType: { name: '   ' },
			today: '2026-09-15',
		});
		expect(result.lessonTypeOptionId).toBe('opt-2');
		expect(result.lessonTypeName).toBeNull();
		expect(result.billing.tariff).toBe('adult');
	});
});

describe('buildStripeTuitionProductName', () => {
	it('builds a shared option product title without student names', () => {
		expect(
			buildStripeTuitionProductName({
				lessonTypeName: 'Gitaarles',
				durationMinutes: 30,
				frequency: 'weekly',
			}),
		).toBe('Lesgeld · Gitaarles · 30 min · Wekelijks');
	});
});

describe('pickSharedRecurringMonthlyPriceId', () => {
	it('reuses an active monthly price with the same unit amount', () => {
		expect(
			pickSharedRecurringMonthlyPriceId(
				[
					{
						id: 'price_old',
						active: true,
						unit_amount: 7000,
						recurring: { interval: 'month', interval_count: 1 },
					},
					{
						id: 'price_match',
						active: true,
						unit_amount: 7338,
						recurring: { interval: 'month', interval_count: 1 },
					},
				],
				7338,
			),
		).toBe('price_match');
	});

	it('ignores inactive or non-monthly prices', () => {
		expect(
			pickSharedRecurringMonthlyPriceId(
				[
					{
						id: 'price_inactive',
						active: false,
						unit_amount: 7338,
						recurring: { interval: 'month', interval_count: 1 },
					},
					{
						id: 'price_yearly',
						active: true,
						unit_amount: 7338,
						recurring: { interval: 'year', interval_count: 1 },
					},
				],
				7338,
			),
		).toBeNull();
	});
});

describe('resolveStartMonthProRata — week × frequency matrix', () => {
	const WEDNESDAY = 3;
	const MONTHLY = 8000;
	const PRICE = 2000;
	const weeklyStarts = {
		week1: '2026-10-05',
		week2: '2026-10-14',
		week3: '2026-10-21',
		week4: '2026-10-28',
	} as const;

	it('lists October 2026 Wednesday occurrences for the fixture', () => {
		expect(getOccurrenceDates(WEDNESDAY, '2026-10-01', '2026-10-31', 'weekly')).toEqual([
			'2026-10-07',
			'2026-10-14',
			'2026-10-21',
			'2026-10-28',
		]);
		expect(getOccurrenceDates(WEDNESDAY, '2026-10-01', '2026-10-31', 'biweekly')).toEqual([
			'2026-10-07',
			'2026-10-21',
		]);
	});

	it('weekly: week 1 start before first lesson → no pro-rata', () => {
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week1,
				dayOfWeek: WEDNESDAY,
				frequency: 'weekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toEqual({
			month: '2026-10',
			isProrated: false,
			missedLessons: 0,
			billableLessons: 4,
			amountCents: MONTHLY,
		});
	});

	it('weekly: week 2–4 deduct missed lessons from monthly', () => {
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week2,
				dayOfWeek: WEDNESDAY,
				frequency: 'weekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 1, amountCents: MONTHLY - PRICE });
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week3,
				dayOfWeek: WEDNESDAY,
				frequency: 'weekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 2, amountCents: MONTHLY - 2 * PRICE });
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week4,
				dayOfWeek: WEDNESDAY,
				frequency: 'weekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 3, amountCents: MONTHLY - 3 * PRICE });
	});

	it('biweekly: same calendar weeks miss fewer occurrences than weekly', () => {
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week2,
				dayOfWeek: WEDNESDAY,
				frequency: 'biweekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 1, amountCents: MONTHLY - PRICE });
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week3,
				dayOfWeek: WEDNESDAY,
				frequency: 'biweekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 1, amountCents: MONTHLY - PRICE });
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week4,
				dayOfWeek: WEDNESDAY,
				frequency: 'biweekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 2, amountCents: MONTHLY - 2 * PRICE });
	});

	it('clamps to zero when missed lessons exceed monthly', () => {
		expect(
			resolveStartMonthProRata({
				startDate: weeklyStarts.week4,
				dayOfWeek: WEDNESDAY,
				frequency: 'weekly',
				monthlyCents: 1000,
				pricePerLessonCents: 2000,
			}),
		).toMatchObject({ isProrated: true, missedLessons: 3, amountCents: 0 });
	});

	it('returns null for August non-billing start', () => {
		expect(
			resolveStartMonthProRata({
				startDate: '2026-08-15',
				dayOfWeek: WEDNESDAY,
				frequency: 'weekly',
				monthlyCents: MONTHLY,
				pricePerLessonCents: PRICE,
			}),
		).toBeNull();
	});
});

describe('nextSchoolYearWindow and anchored period-update phases', () => {
	it('advances one school year from the current window', () => {
		const sy = getSchoolYearForDateString('2027-07-05');
		expect(sy.startYear).toBe(2026);
		expect(nextSchoolYearWindow(sy).start).toBe('2027-09-01');
		expect(nextSchoolYearWindow(sy).end).toBe('2028-07-31');
	});

	it('keeps rebuild/update on the schedule school year via phaseAnchorDate', () => {
		const billing = buildBillingComputationFromLoadedData({
			agreement: {
				id: 'a1',
				student_user_id: 's1',
				lesson_type_id: 'lt1',
				frequency: 'weekly',
				duration_minutes: 30,
				day_of_week: 3,
				start_date: '2027-07-05',
				end_date: null,
				is_active: true,
			},
			option: {
				price_per_lesson_youth_cents: 2000,
				price_per_lesson_adult_cents: 2500,
			},
			dateOfBirth: '2010-01-01',
			today: '2027-08-15',
			phaseAnchorDate: '2027-09-01',
		});
		expect(billing.schoolYear.startYear).toBe(2027);
		expect(billing.periodStart).toBe('2027-09-01');
	});

	it('flags empty billing window when endDate precedes an anchored next-SY schedule', () => {
		expect(() =>
			buildBillingComputationFromLoadedData({
				agreement: {
					id: 'a1',
					student_user_id: 's1',
					lesson_type_id: 'lt1',
					frequency: 'weekly',
					duration_minutes: 30,
					day_of_week: 3,
					start_date: '2027-07-05',
					end_date: '2027-07-31',
					is_active: true,
				},
				option: {
					price_per_lesson_youth_cents: 2000,
					price_per_lesson_adult_cents: 2500,
				},
				dateOfBirth: '2010-01-01',
				today: '2027-07-10',
				phaseAnchorDate: '2027-09-01',
			}),
		).toThrow(EMPTY_BILLING_WINDOW_MESSAGE);
		expect(isEmptyBillingWindowError(new Error(EMPTY_BILLING_WINDOW_MESSAGE))).toBe(true);
		expect(isEmptyBillingWindowError(new Error('other'))).toBe(false);
		expect(isEmptyBillingWindowError('Geen lesperiode binnen het huidige schooljaar.')).toBe(false);
	});
});
