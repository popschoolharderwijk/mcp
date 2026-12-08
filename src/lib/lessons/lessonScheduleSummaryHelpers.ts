import { parse } from 'date-fns';
import { DATE_FORMAT_DB, formatDateToDb, now } from '@/lib/date/date-format';
import { DAY_NAMES } from '@/lib/date/day-index';
import { addInterval, getFirstOccurrenceInRange } from '@/lib/lessonHelpers';
import { formatTime, normalizeTime } from '@/lib/time/time-format';
import type { LessonFrequency } from '@/types/lesson-agreements';

export function formatLessonDurationLabel(minutes: number | null | undefined): string | null {
	if (minutes == null) return null;
	return `${minutes} min`;
}

export function formatRecurringLessonSlotLabel(dayOfWeek: number, startTime: string): string {
	const dayName = DAY_NAMES[dayOfWeek] ?? '-';
	const timeLabel = formatTime(startTime);
	if (!timeLabel) return dayName;
	return `${dayName} om ${timeLabel}`;
}

function parseDbDateLocal(dateStr: string): Date | null {
	const parsed = parse(dateStr, DATE_FORMAT_DB, now());
	if (Number.isNaN(parsed.getTime())) return null;
	parsed.setHours(12, 0, 0, 0);
	return parsed;
}

/** Next occurrence on/after `fromDate` within the agreement period. */
export function resolveNearestLessonOccurrenceDate(params: {
	dayOfWeek: number;
	frequency: LessonFrequency;
	startDate: string;
	endDate: string | null;
	fromDate: string;
}): string | null {
	const periodStart = parseDbDateLocal(params.startDate);
	const from = parseDbDateLocal(params.fromDate);
	if (!periodStart || !from) return null;

	const rangeStart = new Date(Math.max(from.getTime(), periodStart.getTime()));
	rangeStart.setHours(12, 0, 0, 0);
	const occurrence = getFirstOccurrenceInRange(params.dayOfWeek, rangeStart, periodStart, params.frequency);
	occurrence.setHours(12, 0, 0, 0);

	while (occurrence < rangeStart) {
		addInterval(occurrence, params.frequency);
	}

	if (params.endDate) {
		const periodEnd = parseDbDateLocal(params.endDate);
		if (!periodEnd) return null;
		if (occurrence > periodEnd) return null;
	}

	return formatDateToDb(occurrence);
}

export type AgreementAgendaFocusSeries = {
	id: string;
	start_date: string;
	start_time: string;
	recurring_frequency: LessonFrequency | null;
	recurring_end_date: string | null;
};

/** First recurring series whose start_time matches the agreement slot. */
export function pickAgendaSeriesByStartTime(
	events: ReadonlyArray<AgreementAgendaFocusSeries>,
	startTime: string,
): AgreementAgendaFocusSeries | null {
	const target = normalizeTime(startTime);
	if (!target) return null;
	return events.find((event) => normalizeTime(event.start_time) === target) ?? null;
}

/** Prefer linked agenda-event series when present so biweekly phase/time match the calendar. */
export function buildAgreementLessonAgendaFocus(input: {
	dayOfWeek: number;
	frequency: LessonFrequency;
	startDate: string;
	endDate: string | null;
	startTime: string;
	fromDate: string;
	agendaEvent?: AgreementAgendaFocusSeries | null;
}): { focusDate: string; focusStartTime: string; focusEventId: string | null } | null {
	const seriesStart = input.agendaEvent?.start_date ?? input.startDate;
	const seriesEnd = input.agendaEvent?.recurring_end_date ?? input.endDate;
	const seriesFrequency = input.agendaEvent?.recurring_frequency ?? input.frequency;
	const seriesTime = input.agendaEvent?.start_time ?? input.startTime;
	const focusDate = resolveNearestLessonOccurrenceDate({
		dayOfWeek: input.dayOfWeek,
		frequency: seriesFrequency,
		startDate: seriesStart,
		endDate: seriesEnd,
		fromDate: input.fromDate,
	});
	if (!focusDate) return null;
	return {
		focusDate,
		focusStartTime: seriesTime,
		focusEventId: input.agendaEvent?.id || null,
	};
}
