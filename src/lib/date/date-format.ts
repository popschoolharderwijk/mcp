import { differenceInYears, format, parse, parseISO } from 'date-fns';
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

/** Whole years of age from a DB date-of-birth string; `-` when missing or invalid. */
export function formatAgeFromDateOfBirth(dateOfBirth: string | null | undefined): string {
	if (!dateOfBirth?.trim()) return '-';
	const dob = parse(dateOfBirth, DATE_FORMAT_DB, now());
	if (Number.isNaN(dob.getTime())) return '-';
	return String(differenceInYears(now(), dob));
}

export function formatDateToDb(date: Date) {
	return format(date, DATE_FORMAT_DB);
}

export function formatDbDateLong(dateStr: string) {
	const parsed = parseISO(dateStr);
	if (Number.isNaN(parsed.getTime())) return '-';
	return format(parsed, 'EEEE d MMMM', { locale: nl });
}

const NL_DATE_WEEKDAY_SHORT = new Intl.DateTimeFormat('nl-NL', {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
});

/** Short Dutch weekday + day + month (e.g. ma 19 dec). */
export function formatDbDateWeekdayShort(dateStr: string) {
	const parsed = parseISO(dateStr);
	if (Number.isNaN(parsed.getTime())) return '-';
	return NL_DATE_WEEKDAY_SHORT.format(parsed);
}

/** Long Dutch date with year (e.g. woensdag 21 juni 2026). */
export function formatDbDateLongYear(dateStr: string) {
	const parsed = parse(dateStr, DATE_FORMAT_DB, now());
	if (Number.isNaN(parsed.getTime())) return '-';
	return format(parsed, 'EEEE d MMMM yyyy', { locale: nl });
}

/** Dutch date with year, no weekday (e.g. 12 juni 2025). */
export function formatDbDateYear(dateStr: string) {
	const parsed = parse(dateStr, DATE_FORMAT_DB, now());
	if (Number.isNaN(parsed.getTime())) return '-';
	return format(parsed, 'd MMMM yyyy', { locale: nl });
}

const NL_DATE_TIME_LONG_YEAR = new Intl.DateTimeFormat('nl-NL', {
	timeZone: 'Europe/Amsterdam',
	weekday: 'long',
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
});

/** Long Dutch date + time with year in Europe/Amsterdam (e.g. dinsdag 1 december 2026 om 14:42). */
export function formatDateTimeLongYear(date: Date): string {
	if (Number.isNaN(date.getTime())) return '-';
	return NL_DATE_TIME_LONG_YEAR.format(date);
}

/** Between date and time in short UI labels (e.g. `08-03-2026 · 14:30`). */
export const DATE_TIME_UI_SEPARATOR = ' · ' as const;

/** Short date for tables/lists (`dd-MM-yyyy`). */
export function formatDateShort(date: Date): string {
	if (Number.isNaN(date.getTime())) return '-';
	return format(date, DATE_FORMAT_UI, { locale: nl });
}

/** Short date + time for tables/lists (`dd-MM-yyyy · HH:mm`). */
export function formatDateTimeShort(date: Date): string {
	if (Number.isNaN(date.getTime())) return '-';
	return `${formatDateShort(date)}${DATE_TIME_UI_SEPARATOR}${format(date, 'HH:mm', { locale: nl })}`;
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
