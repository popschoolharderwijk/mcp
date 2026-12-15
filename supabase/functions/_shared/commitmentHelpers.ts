/**
 * Commitment floor and cancellation effective-date math.
 * Mirrors private SQL `compute_commitment_end` / `compute_cancellation_effective_date`.
 */

import { getSchoolYearForDateString, type SchoolYearBounds } from './schoolYearBoundsHelpers.ts';

const DEFAULT_MIN_COMMITMENT_MONTHS = 6;

/** Add calendar months with PostgreSQL-style day clamping (e.g. 31 Aug + 6 → 28 Feb). */
function addCalendarMonthsUtc(date: Date, months: number): Date {
	const year = date.getUTCFullYear();
	const month = date.getUTCMonth();
	const day = date.getUTCDate();
	const targetMonth = month + months;
	const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
	return new Date(Date.UTC(year, targetMonth, Math.min(day, lastDay)));
}

/** End of the calendar month that contains (start + N months − 1 day). */
export function computeCommitmentEnd(startDate: string, months: number = DEFAULT_MIN_COMMITMENT_MONTHS): string {
	const safeMonths = Math.max(1, months);
	const [y, m, d] = startDate.split('-').map(Number);
	const mid = addCalendarMonthsUtc(new Date(Date.UTC(y, m - 1, d)), safeMonths);
	mid.setUTCDate(mid.getUTCDate() - 1);
	const end = new Date(Date.UTC(mid.getUTCFullYear(), mid.getUTCMonth() + 1, 0));
	return end.toISOString().slice(0, 10);
}

function addDaysIso(dateStr: string, days: number): string {
	const [y, m, d] = dateStr.split('-').map(Number);
	const next = new Date(Date.UTC(y, m - 1, d + days));
	return next.toISOString().slice(0, 10);
}

type CancellationEffectiveDateInput = {
	today: string;
	commitmentEnd: string;
	noticeDays: number;
	schoolYear: SchoolYearBounds;
	existingEndDate?: string | null;
};

/**
 * Earliest stop date after notice: commitment floor while inside the first term,
 * else current (or next) school-year end. An existing end that is still ≥ commitment
 * and earlier than that computed date wins.
 */
export function computeCancellationEffectiveDate(input: CancellationEffectiveDateInput): string {
	const noticeDate = addDaysIso(input.today, Math.max(0, input.noticeDays));
	let computed: string;

	if (noticeDate <= input.commitmentEnd) {
		computed = input.commitmentEnd;
	} else {
		const schoolEnd = getSchoolYearForDateString(input.today, input.schoolYear).end;
		if (noticeDate <= schoolEnd) {
			computed = schoolEnd;
		} else {
			const dayAfter = addDaysIso(schoolEnd, 1);
			computed = getSchoolYearForDateString(dayAfter, input.schoolYear).end;
		}
	}

	const existing = input.existingEndDate?.trim() ? input.existingEndDate : null;
	if (existing && existing < computed && existing >= input.commitmentEnd) {
		return existing;
	}
	return computed;
}
