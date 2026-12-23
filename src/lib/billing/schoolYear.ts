/**
 * School year helpers for lesson fee billing UI and agreement defaults.
 * Window math lives in schoolYearBoundsHelpers (shared with edge Stripe billing).
 */

import { countRemainingLessonWeeks, type NoLessonPeriodDateRange } from '@/lib/billing/lessonWeeksCheckHelpers';
import { formatDateToDb, formatDbDateLongYear, now } from '@/lib/date/date-format';
import { monthLabelNl } from '@/lib/date/month-labels';
import {
	billingMonthsPerSchoolYear,
	clampToSchoolYear,
	getSchoolYearForDateString,
	isNonBillingMonthString,
	type SchoolYearBounds,
	type SchoolYearWindow,
} from '../../../supabase/functions/_shared/billing/schoolYearBoundsHelpers.ts';

export type { SchoolYearBounds };
export { billingMonthsPerSchoolYear, clampToSchoolYear, getSchoolYearForDateString, isNonBillingMonthString };

/** Default agreement/group end date: end of the school year that `asOf` belongs to. */
export function resolveDefaultAgreementEndDate(asOf: Date, bounds: SchoolYearBounds): string {
	return getSchoolYearForDateString(formatDateToDb(asOf), bounds).end;
}

interface SchoolYearOverview {
	/** Dutch long start date with weekday (e.g. dinsdag 1 september 2026). */
	startLabel: string;
	/** Dutch long end date with weekday. */
	endLabel: string;
	/** Distinct billing months in the school-year window. */
	billingMonths: number;
	/** Dutch lowercase month names outside the school year, joined for display; null when none. */
	nonBillingMonthsLabel: string | null;
	/** Whole weeks left after subtracting no-lesson weeks in the upcoming school year. */
	remainingLessonWeeks: number;
}

/** Join Dutch labels with commas and a final “en”. */
function joinDutchList(items: readonly string[]): string {
	if (items.length === 1) return items[0];
	const last = items[items.length - 1];
	const head = items.slice(0, -1).join(', ');
	return `${head} en ${last}`;
}

/** Current school-year window labels + billing-moment / remaining-weeks check for settings. */
export function schoolYearOverview(
	bounds: SchoolYearBounds,
	asOf: Date = now(),
	periods: ReadonlyArray<NoLessonPeriodDateRange> = [],
): SchoolYearOverview {
	const window: SchoolYearWindow = getSchoolYearForDateString(formatDateToDb(asOf), bounds);
	const gaps = nonBillingMonthLabels(bounds);
	return {
		startLabel: formatDbDateLongYear(window.start),
		endLabel: formatDbDateLongYear(window.end),
		billingMonths: billingMonthsPerSchoolYear(bounds),
		nonBillingMonthsLabel: gaps.length === 0 ? null : joinDutchList(gaps),
		remainingLessonWeeks: countRemainingLessonWeeks({
			schoolStart: window.start,
			schoolEnd: window.end,
			periods,
		}),
	};
}

/** Calendar months (1–12) that fall inside the school-year window, in order. */
function monthsInSchoolYear(bounds: SchoolYearBounds): Set<number> {
	const months = new Set<number>();
	let month = bounds.start_month;
	for (;;) {
		months.add(month);
		if (month === bounds.end_month) break;
		month = month === 12 ? 1 : month + 1;
	}
	return months;
}

/** Dutch lowercase labels for months outside the school-year window (non-billing gap). */
export function nonBillingMonthLabels(bounds: SchoolYearBounds): string[] {
	const inYear = monthsInSchoolYear(bounds);
	const labels: string[] = [];
	for (let month = 1; month <= 12; month += 1) {
		if (!inYear.has(month)) {
			labels.push(monthLabelNl(month).toLowerCase());
		}
	}
	return labels;
}

/**
 * Monthly billing caption for the agreement preview, e.g.
 * `Maandbedrag (× 11, augustus geen afschrijving)` for Sep–Jul.
 */
export function describeMonthlyBillingCaption(bounds: SchoolYearBounds): string {
	const billingMonths = billingMonthsPerSchoolYear(bounds);
	const gaps = nonBillingMonthLabels(bounds);
	if (gaps.length === 0) {
		return `Maandbedrag (× ${billingMonths})`;
	}
	return `Maandbedrag (× ${billingMonths}, ${joinDutchList(gaps)} geen afschrijving)`;
}
