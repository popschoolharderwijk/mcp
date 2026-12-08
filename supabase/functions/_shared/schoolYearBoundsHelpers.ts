/**
 * School-year window math shared by edge billing and frontend settings/billing UI.
 * Bounds come from app_settings.school_year (full months: 1st … last day).
 */

import { resolveSchoolYearStartAndEndYear } from './schoolYearStartYearHelpers.ts';

export interface SchoolYearBounds {
	start_month: number;
	end_month: number;
}

export interface SchoolYearWindow {
	/** YYYY-MM-DD inclusive start (1st of start_month). */
	start: string;
	/** YYYY-MM-DD inclusive end (last day of end_month). */
	end: string;
	/** Calendar year of the school-year start. */
	startYear: number;
}

/** Bootstrap default — keep in sync with supabase/seeds/bootstrap.sql app_settings.school_year. */
export const DEFAULT_SCHOOL_YEAR_BOUNDS: SchoolYearBounds = {
	start_month: 9,
	end_month: 7,
};

function pad(n: number): string {
	return n.toString().padStart(2, '0');
}

function monthDayOrdinal(month: number, day: number): number {
	return month * 100 + day;
}

function lastDayOfMonthUtc(year: number, month: number): number {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * School year a YYYY-MM-DD string falls in (UTC noon probe).
 * Dates in the gap between end and next start belong to the upcoming school year.
 */
export function getSchoolYearForDateString(
	dateStr: string,
	bounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS,
): SchoolYearWindow {
	const d = new Date(`${dateStr}T12:00:00Z`);
	const year = d.getUTCFullYear();
	const month = d.getUTCMonth() + 1;
	const day = d.getUTCDate();
	const asOf = monthDayOrdinal(month, day);
	const startOrd = monthDayOrdinal(bounds.start_month, 1);
	const endOrd = monthDayOrdinal(bounds.end_month, lastDayOfMonthUtc(2024, bounds.end_month));

	const { startYear, endYear } = resolveSchoolYearStartAndEndYear(year, asOf, startOrd, endOrd);
	return {
		startYear,
		start: `${startYear}-${pad(bounds.start_month)}-01`,
		end: `${endYear}-${pad(bounds.end_month)}-${pad(lastDayOfMonthUtc(endYear, bounds.end_month))}`,
	};
}

/**
 * Effective billing window within a given school year,
 * bounded by the agreement (start_date / end_date).
 */
export function clampToSchoolYear(
	schoolYear: SchoolYearWindow,
	agreementStartDate: string,
	agreementEndDate: string | null,
): { start: string; end: string } | null {
	const start = agreementStartDate > schoolYear.start ? agreementStartDate : schoolYear.start;
	const end = agreementEndDate && agreementEndDate < schoolYear.end ? agreementEndDate : schoolYear.end;
	if (start > end) return null;
	return { start, end };
}

/** True if YYYY-MM-DD falls outside the school-year lesson window (non-billing gap). */
export function isNonBillingMonthString(
	dateStr: string,
	bounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS,
): boolean {
	const window = getSchoolYearForDateString(dateStr, bounds);
	return dateStr < window.start || dateStr > window.end;
}

/**
 * Number of distinct calendar months that overlap the school-year window
 * (used to spread yearly fees). For Sep–Jul this is 11.
 */
export function billingMonthsPerSchoolYear(bounds: SchoolYearBounds = DEFAULT_SCHOOL_YEAR_BOUNDS): number {
	const sample = getSchoolYearForDateString(`${new Date().getUTCFullYear()}-10-15`, bounds);
	const start = new Date(`${sample.start}T12:00:00Z`);
	const end = new Date(`${sample.end}T12:00:00Z`);
	return (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth()) + 1;
}
