/** Pure billing helpers shared by Deno edge functions (no Deno/Stripe/Supabase imports). */

import { amountsFromLessonWeeks } from '../../../src/lib/billing/billingLessonCountHelpers.ts';
import { getFrequencyLabel } from '../../../src/lib/frequenciesHelpers.ts';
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

export type { SchoolYearBounds };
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

export function pickAgeTariff(
	dob: string | null | undefined,
	onDate: string,
	ageThresholdYears: number = DEFAULT_VAT_AGE_THRESHOLD_YEARS,
): AgeTariff {
	if (!dob) return 'adult';
	const ref = new Date(`${onDate}T12:00:00Z`);
	const birth = new Date(`${dob}T12:00:00Z`);
	const thresholdBirthday = new Date(birth);
	thresholdBirthday.setUTCFullYear(thresholdBirthday.getUTCFullYear() + ageThresholdYears);
	return ref >= thresholdBirthday ? 'adult' : 'youth';
}

export interface BillingPhase {
	startUnix: number;
	endUnix: number;
	amountCents: number;
	label: string;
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

/** Build one phase per billing month with a flat monthly amount (skips school-year gap months). */
export function buildPhases(
	periodStart: string,
	periodEnd: string,
	monthlyCents: number,
	schoolYearBounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS,
): BillingPhase[] {
	const start = new Date(`${periodStart}T00:00:00Z`);
	const end = new Date(`${periodEnd}T00:00:00Z`);
	const months = collectBillingMonths(periodStart, periodEnd, schoolYearBounds);
	return months.map((month, index) => {
		const { startUnix, endUnix } = phaseWindowForMonth(months, index, start, end);
		return {
			startUnix,
			endUnix,
			amountCents: monthlyCents,
			label: `${month.getUTCFullYear()}-${pad(month.getUTCMonth() + 1)}`,
		};
	});
}

export function resolveBillingReferenceDate(agreementStart: string, today: string): string {
	return agreementStart > today ? agreementStart : today;
}

export function pickPriceCentsForTariff(
	option: {
		price_per_lesson_youth_cents: number | null;
		price_per_lesson_adult_cents: number | null;
	},
	tariff: AgeTariff,
): number | null {
	return tariff === 'youth' ? option.price_per_lesson_youth_cents : option.price_per_lesson_adult_cents;
}

export function assertPositiveYearlyCents(yearlyCents: number): void {
	if (yearlyCents <= 0) throw new Error('Geen lessen in dit schooljaar; geen betaling aangemaakt.');
}

export function assertHasBillingPhases(phaseCount: number): void {
	if (phaseCount === 0) throw new Error('Geen betaalmaanden te plannen.');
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
}

export function buildBillingComputationFromLoadedData(input: {
	agreement: BillingComputationAgreement & { is_active: boolean };
	option: {
		price_per_lesson_youth_cents: number | null;
		price_per_lesson_adult_cents: number | null;
	};
	dateOfBirth: string | null;
	today: string;
	schoolYearBounds?: SchoolYearBounds;
	lessonWeeks?: number;
	ageThresholdYears?: number;
}): BillingComputation {
	if (!input.agreement.is_active) throw new Error('Lesovereenkomst is niet actief');

	const bounds = input.schoolYearBounds ?? DEFAULT_SCHOOL_YEAR_BOUNDS;
	const ref = resolveBillingReferenceDate(input.agreement.start_date, input.today);
	const schoolYear = getSchoolYearForDateString(ref, bounds);
	const window = clampToSchoolYear(schoolYear, input.agreement.start_date, input.agreement.end_date);
	if (!window) throw new Error('Geen lesperiode binnen het huidige schooljaar.');

	const tariff = pickAgeTariff(input.dateOfBirth, window.start, input.ageThresholdYears);
	const pricePerLessonCents = pickPriceCentsForTariff(input.option, tariff);
	if (!pricePerLessonCents || pricePerLessonCents <= 0) {
		throw new Error(`Geen prijs ingesteld voor tarief ${tariff}.`);
	}

	const yearly = calculateYearly({
		frequency: input.agreement.frequency,
		pricePerLessonCents,
		lessonWeeks: input.lessonWeeks,
		schoolYearBounds: bounds,
	});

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
	};
}

/** Map DB load results into schedule tuition context (null-safe coalescing lives here). */
export function assembleBillingContextFromLoadedRows(input: {
	agreement: BillingComputationAgreement & { is_active: boolean };
	option: {
		id: string;
		price_per_lesson_youth_cents: number | null;
		price_per_lesson_adult_cents: number | null;
	};
	student: { date_of_birth: string | null } | null | undefined;
	lessonType: { name: string } | null | undefined;
	today: string;
	schoolYearBounds?: SchoolYearBounds;
	lessonWeeks?: number;
	ageThresholdYears?: number;
}): {
	billing: BillingComputation;
	lessonTypeOptionId: string;
	lessonTypeName: string | null;
} {
	return {
		billing: buildBillingComputationFromLoadedData({
			agreement: input.agreement,
			option: {
				price_per_lesson_youth_cents: input.option.price_per_lesson_youth_cents,
				price_per_lesson_adult_cents: input.option.price_per_lesson_adult_cents,
			},
			dateOfBirth: input.student?.date_of_birth ?? null,
			today: input.today,
			schoolYearBounds: input.schoolYearBounds,
			lessonWeeks: input.lessonWeeks,
			ageThresholdYears: input.ageThresholdYears,
		}),
		lessonTypeOptionId: input.option.id,
		lessonTypeName: input.lessonType?.name?.trim() || null,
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

/** Shared tuition Product keyed by lesson_type_option (concurrent webhooks share one create). */
export function buildLessonProductIdempotencyKey(lessonTypeOptionId: string): string {
	return `mcp_lesson_product_${lessonTypeOptionId}`;
}

/** Fresh key when the stable product key replayed a deleted Product after a catalog wipe. */
export function buildLessonProductRecoveryIdempotencyKey(lessonTypeOptionId: string, nonce: string): string {
	return `mcp_lesson_product_${lessonTypeOptionId}_recreate_${nonce}`;
}

/** Shared recurring Price under that Product, keyed by unit amount (youth/adult). */
export function buildLessonPhasePriceIdempotencyKey(lessonTypeOptionId: string, amountCents: number): string {
	return `mcp_lesson_price_${lessonTypeOptionId}_${amountCents}`;
}

/** Fresh key when the stable price key replayed a deleted Price after a catalog wipe. */
export function buildLessonPhasePriceRecoveryIdempotencyKey(
	lessonTypeOptionId: string,
	amountCents: number,
	nonce: string,
): string {
	return `mcp_lesson_price_${lessonTypeOptionId}_${amountCents}_recreate_${nonce}`;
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

/** Shared Product title for a lesson_type_option (no student / school year). */
export function buildStripeTuitionProductName(input: {
	lessonTypeName?: string | null;
	durationMinutes?: number | null;
	frequency?: LessonFrequency | null;
}): string {
	const freqLabel = input.frequency ? getFrequencyLabel(input.frequency) : null;
	const durationLabel = input.durationMinutes != null ? `${input.durationMinutes} min` : null;
	const rest = [input.lessonTypeName?.trim() || null, durationLabel, freqLabel].filter((part): part is string =>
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

export function buildLessonTypeOptionProductSearchQuery(lessonTypeOptionId: string): string {
	return `metadata['lesson_type_option_id']:'${lessonTypeOptionId}'`;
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
