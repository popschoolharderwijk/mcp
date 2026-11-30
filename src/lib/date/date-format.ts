import { format, parse, parseISO } from 'date-fns';
import { nl } from 'date-fns/locale';

/** date-fns token pattern for Dutch UI dates (day-month-year). */
export const DATE_FORMAT_UI = 'dd-MM-yyyy' as const;
/** Placeholder shown in date inputs (jjjj = jaar). */
export const DATE_FORMAT_UI_PLACEHOLDER = 'dd-mm-jjjj' as const;
export const DATE_FORMAT_DB = 'yyyy-MM-dd' as const;

export function now() {
	return new Date();
}

export function formatDbDateToUi(dateStr: string) {
	if (!dateStr?.trim()) return '-';
	const parsed = parse(dateStr, DATE_FORMAT_DB, now());
	if (Number.isNaN(parsed.getTime())) return '-';
	return format(parsed, DATE_FORMAT_UI, { locale: nl });
}

export function formatDateToDb(date: Date) {
	return format(date, DATE_FORMAT_DB);
}

export function formatDbDateLong(dateStr: string) {
	const parsed = parseISO(dateStr);
	if (Number.isNaN(parsed.getTime())) return '-';
	return format(parsed, 'EEEE d MMMM', { locale: nl });
}

/** Long Dutch date + time (e.g. maandag 30 november om 16:44). */
export function formatDateTimeLong(date: Date): string {
	if (Number.isNaN(date.getTime())) return '-';
	return format(date, "EEEE d MMMM 'om' HH:mm", { locale: nl });
}

/** Short date + time for tables/lists (nl-NL style: dd-MM-yyyy HH:mm). */
export function formatDateTimeShort(date: Date): string {
	if (Number.isNaN(date.getTime())) return '-';
	return format(date, 'dd-MM-yyyy HH:mm', { locale: nl });
}

function addDaysToDate(date: Date, days: number) {
	const d = new Date(date);
	d.setDate(d.getDate() + days);
	return d;
}

/** Add minutes to a date; returns new Date. */
export function addMinutes(date: Date, minutes: number): Date {
	return new Date(date.getTime() + minutes * 60 * 1000);
}

/** Add days to a DB-format date string (YYYY-MM-DD), returns DB format. */
export function addDaysToDateStr(dateStr: string, days: number): string {
	const d = parseISO(dateStr);
	return formatDateToDb(addDaysToDate(d, days));
}

export function addDaysFromNow(days: number) {
	return addDaysToDate(now(), days);
}

export function getDateForDayOfWeek(dayOfWeek: number, referenceDate: Date) {
	const date = new Date(referenceDate);
	const currentDay = date.getDay();
	const diff = dayOfWeek - currentDay;
	date.setDate(date.getDate() + diff);
	return date;
}
