import type { LessonFrequency } from '@/types/lesson-agreements';

export interface AgendaEventOccurrenceInput {
	start_date: string;
	end_date: string | null;
	recurring: boolean;
	recurring_frequency: LessonFrequency | string | null;
	recurring_end_date: string | null;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole calendar days from `from` to `to` (noon-anchored Date values). */
export function calendarDayDiff(from: Date, to: Date): number {
	return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

/** Whether a recurring series from startDate (optionally until recurringEndDate) occurs on dateStr. */
export function recurringFrequencyOccursOnDate(
	startDate: string,
	recurringEndDate: string | null,
	frequency: string,
	dateStr: string,
): boolean {
	if (dateStr < startDate) return false;
	if (recurringEndDate != null && dateStr > recurringEndDate) return false;

	const date = new Date(`${dateStr}T12:00:00`);
	const seriesStart = new Date(`${startDate}T12:00:00`);
	const dayDiff = calendarDayDiff(seriesStart, date);

	if (frequency === 'daily') return true;
	if (frequency === 'weekly') return dayDiff % 7 === 0;
	if (frequency === 'biweekly') return dayDiff % 14 === 0;
	if (frequency === 'monthly') return date.getDate() === seriesStart.getDate();
	return false;
}

/** Whether an agenda block (including recurring series) occupies this calendar date. */
export function agendaEventOccursOnDate(event: AgendaEventOccurrenceInput, dateStr: string): boolean {
	if (dateStr < event.start_date) return false;
	if (event.recurring) {
		if (!event.recurring_frequency) return false;
		return recurringFrequencyOccursOnDate(
			event.start_date,
			event.recurring_end_date,
			event.recurring_frequency,
			dateStr,
		);
	}
	const rangeEnd = event.end_date ?? event.start_date;
	return dateStr <= rangeEnd;
}

/** Events whose series/range can still touch scheduledDate (after start_date <= date fetch). */
export function agendaEventMayTouchDate(event: AgendaEventOccurrenceInput, scheduledDate: string): boolean {
	if (event.start_date > scheduledDate) return false;
	if (event.recurring) {
		return event.recurring_end_date == null || event.recurring_end_date >= scheduledDate;
	}
	const rangeEnd = event.end_date ?? event.start_date;
	return rangeEnd >= scheduledDate;
}
