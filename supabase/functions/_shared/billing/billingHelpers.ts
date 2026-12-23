/** Pure billing helpers shared by Deno edge functions (no Deno/Stripe/Supabase imports). */

import { amountsFromLessonWeeks } from '../../../../src/lib/billing/billingLessonCountHelpers.ts';
import { getFrequencyLabel } from '../../../../src/lib/frequenciesHelpers.ts';
import {
	billingMonthsPerSchoolYear,
	clampToSchoolYear,
	DEFAULT_SCHOOL_YEAR_BOUNDS,
	getSchoolYearForDateString,
	isNonBillingMonthString,
	type SchoolYearBounds,
	type SchoolYearWindow,
} from './schoolYearBoundsHelpers.ts';

export type LessonFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export { clampToSchoolYear, getSchoolYearForDateString };

const DEFAULT_LESSON_WEEKS = 40;

/** Read school-year JSON from app_settings; fall back to bootstrap defaults. */
export function resolveSchoolYearConfig(value: unknown): {
	bounds: SchoolYearBounds;
	lessonWeeks: number;
} {
	if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
		const record = value as Record<string, unknown>;
		const start_month = record.start_month;
		const end_month = record.end_month;
		const lesson_weeks = record.lesson_weeks;
		if (
			typeof start_month === 'number' &&
			Number.isInteger(start_month) &&
			start_month >= 1 &&
			start_month <= 12 &&
			typeof end_month === 'number' &&
			Number.isInteger(end_month) &&
			end_month >= 1 &&
			end_month <= 12 &&
			typeof lesson_weeks === 'number' &&
			Number.isInteger(lesson_weeks) &&
			lesson_weeks >= 1 &&
			lesson_weeks <= 52
		) {
			return { bounds: { start_month, end_month }, lessonWeeks: lesson_weeks };
		}
	}
	return { bounds: DEFAULT_SCHOOL_YEAR_BOUNDS, lessonWeeks: DEFAULT_LESSON_WEEKS };
}

/** Bootstrap VAT age threshold — sync with app_settings.vat. */
const DEFAULT_VAT_AGE_THRESHOLD_YEARS = 21;

function pad(n: number): string {
	return n.toString().padStart(2, '0');
}

/** Parse age_threshold_years from app_settings.vat (1..100); otherwise bootstrap default. */
export function resolveVatAgeThresholdYears(value: unknown): number {
	if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
		const years = (value as Record<string, unknown>).age_threshold_years;
		if (typeof years === 'number' && Number.isInteger(years) && years >= 1 && years <= 100) {
			return years;
		}
	}
	return DEFAULT_VAT_AGE_THRESHOLD_YEARS;
}

type AppSettingRow = { key: string; value: unknown };

/** School-year bounds/weeks + VAT age threshold from app_settings rows. */
export function resolveBillingSettingsFromAppRows(rows: AppSettingRow[] | null | undefined): {
	schoolYearBounds: SchoolYearBounds;
	lessonWeeks: number;
	ageThresholdYears: number;
} {
	const list = rows ?? [];
	const schoolYear = resolveSchoolYearConfig(list.find((row) => row.key === 'school_year')?.value);
	return {
		schoolYearBounds: schoolYear.bounds,
		lessonWeeks: schoolYear.lessonWeeks,
		ageThresholdYears: resolveVatAgeThresholdYears(list.find((row) => row.key === 'vat')?.value),
	};
}

function ymd(d: Date): string {
	return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Step a date by one frequency interval (UTC, mutates). */
function addInterval(d: Date, f: LessonFrequency): void {
	if (f === 'daily') {
		d.setUTCDate(d.getUTCDate() + 1);
		return;
	}
	if (f === 'weekly') {
		d.setUTCDate(d.getUTCDate() + 7);
		return;
	}
	if (f === 'biweekly') {
		d.setUTCDate(d.getUTCDate() + 14);
		return;
	}
	const day = d.getUTCDate();
	d.setUTCMonth(d.getUTCMonth() + 1);
	const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
	d.setUTCDate(Math.min(day, last));
}

function alignOccurrenceCursor(cur: Date, dayOfWeek: number, frequency: LessonFrequency): void {
	if (frequency !== 'weekly' && frequency !== 'biweekly') return;
	const diff = (dayOfWeek - cur.getUTCDay() + 7) % 7;
	cur.setUTCDate(cur.getUTCDate() + diff);
}

/** Generate occurrence YYYY-MM-DD strings for the given pattern in [start,end]. */
export function getOccurrenceDates(
	dayOfWeek: number,
	startStr: string,
	endStr: string,
	frequency: LessonFrequency,
): string[] {
	const start = new Date(`${startStr}T12:00:00Z`);
	const end = new Date(`${endStr}T12:00:00Z`);
	const cur = new Date(start);
	alignOccurrenceCursor(cur, dayOfWeek, frequency);
	const out: string[] = [];
	while (cur <= end) {
		out.push(ymd(cur));
		addInterval(cur, frequency);
	}
	return out;
}

interface StartMonthProRata {
	/** YYYY-MM of the agreement start month. */
	month: string;
	isProrated: boolean;
	missedLessons: number;
	billableLessons: number;
	amountCents: number;
}

function lastDayOfMonthYmd(yearMonth: string): string {
	const [y, m] = yearMonth.split('-').map(Number);
	const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
	return `${yearMonth}-${pad(last)}`;
}

/**
 * Pro-rata for the agreement start month from missed lesson occurrences before start_date.
 * Billing biweekly cycle anchors to the first dayOfWeek on/after the 1st (getOccurrenceDates).
 * Returns null when the start month is outside the school-year billing window (e.g. August).
 */
export function resolveStartMonthProRata(input: {
	startDate: string;
	dayOfWeek: number;
	frequency: LessonFrequency;
	monthlyCents: number;
	pricePerLessonCents: number;
	schoolYearBounds?: SchoolYearBounds;
}): StartMonthProRata | null {
	const bounds = input.schoolYearBounds ?? DEFAULT_SCHOOL_YEAR_BOUNDS;
	if (isNonBillingMonthString(input.startDate, bounds)) return null;

	const month = input.startDate.slice(0, 7);
	const monthStart = `${month}-01`;
	const monthEnd = lastDayOfMonthYmd(month);
	const occurrences = getOccurrenceDates(input.dayOfWeek, monthStart, monthEnd, input.frequency);
	const missedLessons = occurrences.filter((d) => d < input.startDate).length;
	const billableLessons = occurrences.filter((d) => d >= input.startDate).length;
	const isProrated = missedLessons > 0;
	const amountCents = isProrated
		? Math.max(0, input.monthlyCents - missedLessons * input.pricePerLessonCents)
		: input.monthlyCents;
	return { month, isProrated, missedLessons, billableLessons, amountCents };
}

/** Next school-year window after `schoolYear.startYear` (open-ended July → Sep+). */
export function nextSchoolYearWindow(
	schoolYear: SchoolYearWindow,
	bounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS,
): SchoolYearWindow {
	return getSchoolYearForDateString(`${schoolYear.startYear + 1}-${pad(bounds.start_month)}-01`, bounds);
}

export interface YearlyResult {
	lessonsCount: number;
	yearlyCents: number;
	monthlyCents: number;
}

export function calculateYearly(input: {
	frequency: LessonFrequency;
	pricePerLessonCents: number;
	lessonWeeks?: number;
	schoolYearBounds?: SchoolYearBounds;
}): YearlyResult {
	const bounds = input.schoolYearBounds ?? DEFAULT_SCHOOL_YEAR_BOUNDS;
	const lessonWeeks = input.lessonWeeks ?? DEFAULT_LESSON_WEEKS;
	return amountsFromLessonWeeks({
		lessonWeeks,
		pricePerLessonCents: input.pricePerLessonCents,
		billingMonths: billingMonthsPerSchoolYear(bounds),
		frequency: input.frequency,
	});
}

export type AgeTariff = 'youth' | 'adult';

/**
 * First calendar month (YYYY-MM-01) when the adult tariff applies: 1st of the month
 * after the Nth birthday. Year/month arithmetic only (leap-day safe).
 */
export function adultTariffStartMonth(
	dateOfBirth: string | null | undefined,
	ageThresholdYears: number = DEFAULT_VAT_AGE_THRESHOLD_YEARS,
): string | null {
	if (!dateOfBirth) return null;
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
	if (!match) return null;
	const birthYear = Number(match[1]);
	const birthMonth = Number(match[2]);
	let year = birthYear + ageThresholdYears;
	let month = birthMonth + 1;
	if (month > 12) {
		month = 1;
		year += 1;
	}
	return `${year}-${pad(month)}-01`;
}

/** Adult iff billing month start (YYYY-MM-01 or YYYY-MM) is on/after adultTariffStartMonth. */
export function pickAgeTariffForBillingMonth(
	dateOfBirth: string | null | undefined,
	monthStart: string,
	ageThresholdYears: number = DEFAULT_VAT_AGE_THRESHOLD_YEARS,
): AgeTariff {
	const adultFrom = adultTariffStartMonth(dateOfBirth, ageThresholdYears);
	if (!adultFrom) return 'adult';
	const monthKey = monthStart.length === 7 ? `${monthStart}-01` : monthStart;
	return monthKey >= adultFrom ? 'adult' : 'youth';
}

export interface BillingPhase {
	startUnix: number;
	endUnix: number;
	amountCents: number;
	label: string;
	tariff: AgeTariff;
}

interface BuildPhasesAmounts {
	youthMonthlyCents: number | null;
	adultMonthlyCents: number | null;
	dateOfBirth: string | null | undefined;
	ageThresholdYears?: number;
}

function collectBillingMonths(
	periodStart: string,
	periodEnd: string,
	bounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS,
): Date[] {
	const start = new Date(`${periodStart}T00:00:00Z`);
	const end = new Date(`${periodEnd}T00:00:00Z`);
	let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
	const months: Date[] = [];
	while (cursor <= end) {
		const probe = `${cursor.getUTCFullYear()}-${pad(cursor.getUTCMonth() + 1)}-15`;
		if (!isNonBillingMonthString(probe, bounds)) months.push(new Date(cursor));
		cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
	}
	return months;
}

function phaseWindowForMonth(
	months: Date[],
	index: number,
	periodStart: Date,
	periodEnd: Date,
): { startUnix: number; endUnix: number } {
	const month = months[index];
	const next =
		index + 1 < months.length
			? months[index + 1]
			: new Date(Date.UTC(periodEnd.getUTCFullYear(), periodEnd.getUTCMonth() + 1, 1));
	const phaseStart = index === 0 ? periodStart : month;
	return {
		startUnix: Math.floor(phaseStart.getTime() / 1000),
		endUnix: Math.floor(next.getTime() / 1000),
	};
}

function monthlyCentsForTariff(amounts: BuildPhasesAmounts, tariff: AgeTariff): number {
	const cents = tariff === 'youth' ? amounts.youthMonthlyCents : amounts.adultMonthlyCents;
	if (cents == null || cents <= 0) {
		throw new Error(`Geen prijs ingesteld voor tarief ${tariff}.`);
	}
	return cents;
}

/** One phase per billing month; amount/tariff follow 1st-of-month-after-Nth-birthday (skips gap months). */
export function buildPhases(
	periodStart: string,
	periodEnd: string,
	amounts: BuildPhasesAmounts,
	schoolYearBounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS,
): BillingPhase[] {
	const start = new Date(`${periodStart}T00:00:00Z`);
	const end = new Date(`${periodEnd}T00:00:00Z`);
	const ageThresholdYears = amounts.ageThresholdYears ?? DEFAULT_VAT_AGE_THRESHOLD_YEARS;
	const months = collectBillingMonths(periodStart, periodEnd, schoolYearBounds);
	return months.map((month, index) => {
		const { startUnix, endUnix } = phaseWindowForMonth(months, index, start, end);
		const label = `${month.getUTCFullYear()}-${pad(month.getUTCMonth() + 1)}`;
		const tariff = pickAgeTariffForBillingMonth(amounts.dateOfBirth, `${label}-01`, ageThresholdYears);
		return {
			startUnix,
			endUnix,
			amountCents: monthlyCentsForTariff(amounts, tariff),
			label,
			tariff,
		};
	});
}

export function resolveBillingReferenceDate(agreementStart: string, today: string): string {
	return agreementStart > today ? agreementStart : today;
}

export function resolveOneOffAmountCents(input: {
	priceYouthCents: number;
	priceAdultCents: number;
	dateOfBirth: string | null | undefined;
	today: string;
}): number {
	const tariff = pickAgeTariffForBillingMonth(input.dateOfBirth, `${input.today.slice(0, 7)}-01`);
	return tariff === 'youth' ? input.priceYouthCents : input.priceAdultCents;
}

export function pickPriceCentsForTariff(
	option: {
		price_youth_cents: number | null;
		price_adult_cents: number | null;
	},
	tariff: AgeTariff,
): number | null {
	return tariff === 'youth' ? option.price_youth_cents : option.price_adult_cents;
}

export function assertPositiveYearlyCents(yearlyCents: number): void {
	if (yearlyCents <= 0) throw new Error('Geen lessen in dit schooljaar; geen betaling aangemaakt.');
}

export function assertHasBillingPhases(phaseCount: number): void {
	if (phaseCount === 0) throw new Error('Geen betaalmaanden te plannen.');
}

/** Thrown when clampToSchoolYear yields no overlap (also used to cancel unstarted anchored schedules). */
export const EMPTY_BILLING_WINDOW_MESSAGE = 'Geen lesperiode binnen het huidige schooljaar.';

export function isEmptyBillingWindowError(error: unknown): boolean {
	return error instanceof Error && error.message === EMPTY_BILLING_WINDOW_MESSAGE;
}

export function isTerminalScheduleStatus(status: string): boolean {
	return status === 'canceled' || status === 'completed' || status === 'released';
}

export function resolveStripeSubscriptionId(subscription: string | { id?: string } | null | undefined): string | null {
	if (typeof subscription === 'string') return subscription;
	return subscription?.id ?? null;
}

export interface BillingComputationAgreement {
	id: string;
	student_user_id: string;
	lesson_type_id: string;
	frequency: LessonFrequency;
	duration_minutes: number;
	day_of_week: number;
	start_date: string;
	end_date: string | null;
}

export interface BillingComputation {
	agreement: BillingComputationAgreement;
	yearly: YearlyResult;
	tariff: AgeTariff;
	pricePerLessonCents: number;
	periodStart: string;
	periodEnd: string;
	schoolYear: SchoolYearWindow;
	schoolYearBounds: SchoolYearBounds;
	youthMonthlyCents: number | null;
	adultMonthlyCents: number | null;
	dateOfBirth: string | null;
	ageThresholdYears: number;
}

function monthlyCentsFromLessonPrice(
	frequency: LessonFrequency,
	pricePerLessonCents: number | null,
	lessonWeeks: number | undefined,
	bounds: SchoolYearBounds,
): number | null {
	if (pricePerLessonCents == null || pricePerLessonCents <= 0) return null;
	return calculateYearly({
		frequency,
		pricePerLessonCents,
		lessonWeeks,
		schoolYearBounds: bounds,
	}).monthlyCents;
}

/** Rebuild schedule phases from a billing computation's stored monthly amounts + DOB. */
export function buildPhasesForBilling(billing: BillingComputation): BillingPhase[] {
	return buildPhases(
		billing.periodStart,
		billing.periodEnd,
		{
			youthMonthlyCents: billing.youthMonthlyCents,
			adultMonthlyCents: billing.adultMonthlyCents,
			dateOfBirth: billing.dateOfBirth,
			ageThresholdYears: billing.ageThresholdYears,
		},
		billing.schoolYearBounds,
	);
}

export function buildBillingComputationFromLoadedData(input: {
	agreement: BillingComputationAgreement & { is_active: boolean };
	option: {
		price_youth_cents: number | null;
		price_adult_cents: number | null;
	};
	dateOfBirth: string | null;
	today: string;
	schoolYearBounds?: SchoolYearBounds;
	lessonWeeks?: number;
	ageThresholdYears?: number;
	/** Existing schedule first-phase day — keeps rebuild/update on the schedule's school year. */
	phaseAnchorDate?: string | null;
}): BillingComputation {
	if (!input.agreement.is_active) throw new Error('Overeenkomst is niet actief');

	const bounds = input.schoolYearBounds ?? DEFAULT_SCHOOL_YEAR_BOUNDS;
	const ageThresholdYears = input.ageThresholdYears ?? DEFAULT_VAT_AGE_THRESHOLD_YEARS;
	const ref =
		input.phaseAnchorDate && input.phaseAnchorDate.length >= 10
			? input.phaseAnchorDate.slice(0, 10)
			: resolveBillingReferenceDate(input.agreement.start_date, input.today);
	const schoolYear = getSchoolYearForDateString(ref, bounds);
	const window = clampToSchoolYear(schoolYear, input.agreement.start_date, input.agreement.end_date);
	if (!window) throw new Error(EMPTY_BILLING_WINDOW_MESSAGE);

	const youthMonthlyCents = monthlyCentsFromLessonPrice(
		input.agreement.frequency,
		input.option.price_youth_cents,
		input.lessonWeeks,
		bounds,
	);
	const adultMonthlyCents = monthlyCentsFromLessonPrice(
		input.agreement.frequency,
		input.option.price_adult_cents,
		input.lessonWeeks,
		bounds,
	);

	const phases = buildPhases(
		window.start,
		window.end,
		{
			youthMonthlyCents,
			adultMonthlyCents,
			dateOfBirth: input.dateOfBirth,
			ageThresholdYears,
		},
		bounds,
	);
	assertHasBillingPhases(phases.length);

	const first = phases[0];
	const tariff = first.tariff;
	const pricePerLessonCents = pickPriceCentsForTariff(input.option, tariff);
	if (!pricePerLessonCents || pricePerLessonCents <= 0) {
		throw new Error(`Geen prijs ingesteld voor tarief ${tariff}.`);
	}

	const yearlyBase = calculateYearly({
		frequency: input.agreement.frequency,
		pricePerLessonCents,
		lessonWeeks: input.lessonWeeks,
		schoolYearBounds: bounds,
	});
	const yearly: YearlyResult = {
		...yearlyBase,
		monthlyCents: first.amountCents,
	};

	return {
		agreement: {
			id: input.agreement.id,
			student_user_id: input.agreement.student_user_id,
			lesson_type_id: input.agreement.lesson_type_id,
			frequency: input.agreement.frequency,
			duration_minutes: input.agreement.duration_minutes,
			day_of_week: input.agreement.day_of_week,
			start_date: input.agreement.start_date,
			end_date: input.agreement.end_date,
		},
		yearly,
		tariff,
		pricePerLessonCents,
		periodStart: window.start,
		periodEnd: window.end,
		schoolYear,
		schoolYearBounds: bounds,
		youthMonthlyCents,
		adultMonthlyCents,
		dateOfBirth: input.dateOfBirth,
		ageThresholdYears,
	};
}

/** Map DB load results into schedule tuition context (null-safe coalescing lives here). */
export function assembleBillingContextFromLoadedRows(input: {
	agreement: BillingComputationAgreement & { is_active: boolean };
	option: {
		id: string;
		price_youth_cents: number | null;
		price_adult_cents: number | null;
	};
	student: { date_of_birth: string | null } | null | undefined;
	lessonForm: { name: string } | null | undefined;
	today: string;
	schoolYearBounds?: SchoolYearBounds;
	lessonWeeks?: number;
	ageThresholdYears?: number;
	phaseAnchorDate?: string | null;
}): {
	billing: BillingComputation;
	lessonFormOptionId: string;
	lessonFormName: string | null;
} {
	return {
		billing: buildBillingComputationFromLoadedData({
			agreement: input.agreement,
			option: {
				price_youth_cents: input.option.price_youth_cents,
				price_adult_cents: input.option.price_adult_cents,
			},
			dateOfBirth: input.student?.date_of_birth ?? null,
			today: input.today,
			schoolYearBounds: input.schoolYearBounds,
			lessonWeeks: input.lessonWeeks,
			ageThresholdYears: input.ageThresholdYears,
			phaseAnchorDate: input.phaseAnchorDate,
		}),
		lessonFormOptionId: input.option.id,
		lessonFormName: input.lessonForm?.name?.trim() || null,
	};
}

/**
 * Shared by checkout complete + setup webhooks so concurrent creates collapse to one schedule.
 * `attemptId` is stable within one mandate attempt (SetupIntent id) so racing handlers share a key,
 * and differs between attempts so Stripe's 24h idempotency window does not reuse a prior create.
 */
export function buildSetupScheduleIdempotencyKey(lessonAgreementId: string, attemptId: string): string {
	return `mcp_setup_schedule_${lessonAgreementId}_${attemptId}`;
}

/** Shared tuition Product keyed by lesson_form_option (concurrent webhooks share one create). */
export function buildLessonProductIdempotencyKey(lessonFormOptionId: string): string {
	return `mcp_lesson_product_${lessonFormOptionId}`;
}

/** Fresh key when the stable product key replayed a deleted Product after a catalog wipe. */
export function buildLessonProductRecoveryIdempotencyKey(lessonFormOptionId: string, nonce: string): string {
	return `mcp_lesson_product_${lessonFormOptionId}_recreate_${nonce}`;
}

/** Shared recurring Price under that Product, keyed by unit amount (youth/adult). */
export function buildLessonPhasePriceIdempotencyKey(lessonFormOptionId: string, amountCents: number): string {
	return `mcp_lesson_price_${lessonFormOptionId}_${amountCents}`;
}

/** Fresh key when the stable price key replayed a deleted Price after a catalog wipe. */
export function buildLessonPhasePriceRecoveryIdempotencyKey(
	lessonFormOptionId: string,
	amountCents: number,
	nonce: string,
): string {
	return `mcp_lesson_price_${lessonFormOptionId}_${amountCents}_recreate_${nonce}`;
}

export function formatBillingSchoolYearLabel(startYear: number): string {
	return `${startYear}/${startYear + 1}`;
}

/** Dutch Stripe Dashboard title for shared tuition products. */
const STRIPE_TUITION_PRODUCT_TITLE = 'Lesgeld';

/** Shared Stripe metadata that pins a Subscription / Schedule to one lesson agreement. */
export function buildAgreementStripeMetadata(
	agreement: Pick<BillingComputationAgreement, 'id' | 'lesson_type_id' | 'frequency' | 'duration_minutes'>,
): Record<string, string> {
	return {
		lesson_agreement_id: agreement.id,
		lesson_type_id: agreement.lesson_type_id,
		frequency: agreement.frequency,
		duration_minutes: String(agreement.duration_minutes),
	};
}

/** Shared Product title for a lesson_form_option (no student / school year). */
export function buildStripeTuitionProductName(input: {
	lessonFormName?: string | null;
	durationMinutes?: number | null;
	frequency?: LessonFrequency | null;
}): string {
	const freqLabel = input.frequency ? getFrequencyLabel(input.frequency) : null;
	const durationLabel = input.durationMinutes != null ? `${input.durationMinutes} min` : null;
	const rest = [input.lessonFormName?.trim() || null, durationLabel, freqLabel].filter((part): part is string =>
		Boolean(part),
	);
	return [STRIPE_TUITION_PRODUCT_TITLE, ...rest].join(' · ');
}

const STRIPE_TUITION_TARIFF_LABELS: Record<AgeTariff, string> = {
	youth: 'Jeugd',
	adult: 'Volwassen',
};

/** Dashboard nickname: maandtermijn + age tariff (amount already shown by Stripe). */
export function buildStripeTuitionPriceNickname(tariff: AgeTariff): string {
	return `Maandtermijn ${STRIPE_TUITION_TARIFF_LABELS[tariff]}`;
}

export function buildLessonFormOptionProductSearchQuery(lessonFormOptionId: string): string {
	return `metadata['lesson_form_option_id']:'${lessonFormOptionId}'`;
}

type RecurringPriceCandidate = {
	id: string;
	active?: boolean | null;
	unit_amount?: number | null;
	recurring?: { interval?: string | null; interval_count?: number | null } | null;
};

/** Prefer an active monthly recurring price with the exact unit amount. */
export function pickSharedRecurringMonthlyPriceId(
	prices: RecurringPriceCandidate[],
	amountCents: number,
): string | null {
	for (const price of prices) {
		if (
			price.active !== false &&
			price.unit_amount === amountCents &&
			price.recurring?.interval === 'month' &&
			(price.recurring.interval_count ?? 1) === 1
		) {
			return price.id;
		}
	}
	return null;
}
