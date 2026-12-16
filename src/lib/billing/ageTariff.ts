/**
 * Age-tariff selection for agreement UI / option snapshots.
 *
 * Tariff is determined on a **reference date** (usually agreement start_date).
 * Mid-year youth→adult switching for Stripe schedules and catch-up invoices lives in
 * edge `billingHelpers` (1st of the month after the Nth birthday) — not here.
 */

import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import type { LessonFrequency } from '@/types/lesson-agreements';

type AgeTariff = 'youth' | 'adult';

/** Lesson option row fields needed to resolve an age-tariff euro price. */
export type TariffPricedOption = {
	duration_minutes: number;
	frequency: LessonFrequency;
	price_per_lesson_youth_cents: number | null;
	price_per_lesson_adult_cents: number | null;
};

/** Duration/frequency/price snapshot used by agreement and signup option selects. */
export type LessonOptionPriceSnapshot = {
	duration_minutes: number;
	frequency: LessonFrequency;
	price_per_lesson: number;
};

/** Dutch UI labels for age-tariff lesson prices. */
export const AGE_TARIFF_LABELS: Record<AgeTariff, string> = {
	youth: 'Jongerenprijs',
	adult: 'Volwassenenprijs',
};

/**
 * Pick which tariff applies for a student on a given date.
 * A student is "adult" once their Nth birthday (age threshold from vat settings)
 * falls on or before the reference date.
 *
 * @param dateOfBirth YYYY-MM-DD or null. When null, falls back to `adult`
 *                    (safe choice: higher tariff, avoids under-billing).
 * @param onDate      Reference date (Date or YYYY-MM-DD).
 * @param ageThresholdYears From app_settings.vat.age_threshold_years.
 */
export function pickAgeTariff(
	dateOfBirth: string | null | undefined,
	onDate: Date | string,
	ageThresholdYears: number = APP_SETTINGS_BOOTSTRAP.vat.age_threshold_years,
): AgeTariff {
	if (!dateOfBirth) return 'adult';
	const ref = typeof onDate === 'string' ? new Date(`${onDate}T12:00:00`) : onDate;
	const dob = new Date(`${dateOfBirth}T12:00:00`);
	const thresholdBirthday = new Date(dob);
	thresholdBirthday.setFullYear(thresholdBirthday.getFullYear() + ageThresholdYears);
	return ref >= thresholdBirthday ? 'adult' : 'youth';
}

interface OptionPrices {
	price_per_lesson_youth_cents: number | null;
	price_per_lesson_adult_cents: number | null;
}

/**
 * Select the matching price (in cents) for the age tariff.
 * @returns null when the selected price is missing on the option.
 */
export function pickPriceCents(option: OptionPrices, tariff: AgeTariff): number | null {
	return tariff === 'youth' ? option.price_per_lesson_youth_cents : option.price_per_lesson_adult_cents;
}

/** Convert whole-cent amounts to euro for agreement snapshots. */
function centsToEuros(cents: number): number {
	return cents / 100;
}

/**
 * Resolve the per-lesson euro price for an option using the student's age tariff
 * on the agreement reference date (usually start_date).
 */
export function resolveLessonOptionPriceEuros(params: {
	option: OptionPrices;
	dateOfBirth: string | null | undefined;
	onDate: string;
	ageThresholdYears?: number;
}): number | null {
	const tariff = pickAgeTariff(params.dateOfBirth, params.onDate, params.ageThresholdYears);
	const cents = pickPriceCents(params.option, tariff);
	if (cents == null) return null;
	return centsToEuros(cents);
}

/** Build a priced option snapshot for the student's age tariff on `onDate`. */
export function buildLessonOptionPriceSnapshot(
	option: TariffPricedOption,
	dateOfBirth: string | null | undefined,
	onDate: string,
	ageThresholdYears?: number,
): LessonOptionPriceSnapshot | null {
	const price_per_lesson = resolveLessonOptionPriceEuros({
		option,
		dateOfBirth,
		onDate,
		ageThresholdYears,
	});
	if (price_per_lesson == null) return null;
	return {
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_per_lesson,
	};
}

/**
 * Prefill snapshot for a known option id. Returns null when a snapshot already
 * exists, the id is missing, or the tariff price cannot be resolved.
 */
export function resolvePrefillOptionSnapshot(params: {
	hasSelectedSnapshot: boolean;
	prefillOptionId: string;
	options: ReadonlyArray<TariffPricedOption & { id: string }>;
	dateOfBirth: string | null | undefined;
	onDate: string;
	ageThresholdYears?: number;
}): LessonOptionPriceSnapshot | null {
	if (params.hasSelectedSnapshot) return null;
	const opt = params.options.find((o) => o.id === params.prefillOptionId);
	if (!opt) return null;
	return buildLessonOptionPriceSnapshot(opt, params.dateOfBirth, params.onDate, params.ageThresholdYears);
}

/**
 * Find the option matching `current` duration/frequency and return a new snapshot
 * only when the resolved tariff price differs.
 */
export function resolveUpdatedOptionTariffSnapshot(params: {
	options: ReadonlyArray<TariffPricedOption>;
	current: LessonOptionPriceSnapshot;
	dateOfBirth: string | null | undefined;
	onDate: string;
	ageThresholdYears?: number;
}): LessonOptionPriceSnapshot | null {
	const opt = params.options.find(
		(o) => o.duration_minutes === params.current.duration_minutes && o.frequency === params.current.frequency,
	);
	if (!opt) return null;
	const snapshot = buildLessonOptionPriceSnapshot(opt, params.dateOfBirth, params.onDate, params.ageThresholdYears);
	if (!snapshot || snapshot.price_per_lesson === params.current.price_per_lesson) return null;
	return snapshot;
}
