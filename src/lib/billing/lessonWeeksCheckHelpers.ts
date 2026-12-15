/**
 * Whole-week (Monday–Sunday) helpers for school-year lesson-week checks
 * and no-lesson period boundaries.
 */

import { addDays, endOfWeek, startOfWeek } from 'date-fns';
import { formatDateToDb } from '@/lib/date/date-format';
import { parseDbDateValue } from '@/lib/date/datePickerHelpers';

const WEEK_STARTS_ON_MONDAY = 1 as const;

export interface NoLessonPeriodDateRange {
	start_date: string;
	end_date: string;
}

function requireDbDate(dateStr: string): Date {
	const parsed = parseDbDateValue(dateStr);
	if (!parsed) {
		throw new Error(`Invalid DB date: ${dateStr}`);
	}
	return parsed;
}

/** Lexicographic max for YYYY-MM-DD (do not use Math.max — it coerces strings to NaN). */
function laterDbDate(left: string, right: string): string {
	return left > right ? left : right;
}

/** Lexicographic min for YYYY-MM-DD (do not use Math.min — it coerces strings to NaN). */
function earlierDbDate(left: string, right: string): string {
	return left < right ? left : right;
}

/** First Monday on or after `dateStr` (never earlier than the official start). */
function ceilDbDateToMonday(dateStr: string): Date {
	const monday = startOfWeek(requireDbDate(dateStr), { weekStartsOn: WEEK_STARTS_ON_MONDAY });
	if (formatDateToDb(monday) < dateStr) {
		return addDays(monday, 7);
	}
	return monday;
}

/** Last Sunday on or before `dateStr` (never later than the official end). */
function floorDbDateToSunday(dateStr: string): Date {
	const sunday = endOfWeek(requireDbDate(dateStr), { weekStartsOn: WEEK_STARTS_ON_MONDAY });
	if (formatDateToDb(sunday) > dateStr) {
		return addDays(sunday, -7);
	}
	return sunday;
}

/**
 * Shrink a no-lesson period to whole Monday–Sunday weeks fully inside the range.
 * A Saturday or Sunday start snaps to the following Monday.
 */
export function snapNoLessonPeriodToWholeWeeks(
	startDate: string,
	endDate: string,
): { start_date: string; end_date: string } {
	return {
		start_date: formatDateToDb(ceilDbDateToMonday(startDate)),
		end_date: formatDateToDb(floorDbDateToSunday(endDate)),
	};
}

/**
 * Mondays `M` where the full week `[M, M+6]` lies inside `[rangeStart, rangeEnd]` (inclusive).
 */
export function listWholeWeekMondaysInRange(rangeStart: string, rangeEnd: string): string[] {
	if (rangeStart > rangeEnd) return [];

	let monday = ceilDbDateToMonday(rangeStart);
	const mondays: string[] = [];
	for (;;) {
		const mondayStr = formatDateToDb(monday);
		const sundayStr = formatDateToDb(addDays(monday, 6));
		if (sundayStr > rangeEnd) break;
		mondays.push(mondayStr);
		monday = addDays(monday, 7);
	}
	return mondays;
}

/** Count whole Monday–Sunday weeks fully inside an inclusive date range. */
export function countWholeWeeksInRange(rangeStart: string, rangeEnd: string): number {
	return listWholeWeekMondaysInRange(rangeStart, rangeEnd).length;
}

/**
 * School-year whole weeks minus union of whole no-lesson weeks overlapping that window.
 * Periods are snapped inward to Monday–Sunday before intersecting.
 */
export function countRemainingLessonWeeks(input: {
	schoolStart: string;
	schoolEnd: string;
	periods: ReadonlyArray<NoLessonPeriodDateRange>;
}): number {
	const schoolMondays = listWholeWeekMondaysInRange(input.schoolStart, input.schoolEnd);
	const freeMondays = new Set<string>();

	for (const period of input.periods) {
		const snapped = snapNoLessonPeriodToWholeWeeks(period.start_date, period.end_date);
		const intersectStart = laterDbDate(snapped.start_date, input.schoolStart);
		const intersectEnd = earlierDbDate(snapped.end_date, input.schoolEnd);
		for (const monday of listWholeWeekMondaysInRange(intersectStart, intersectEnd)) {
			freeMondays.add(monday);
		}
	}

	let remaining = 0;
	for (const monday of schoolMondays) {
		if (!freeMondays.has(monday)) remaining += 1;
	}
	return remaining;
}
