import type { CalendarEvent } from '@/components/agenda/types';
import type { SchoolYearBounds } from '@/lib/billing/schoolYear';
import { addMinutes } from '@/lib/date/date-format';
import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import { hasTimeChange } from '@/lib/time/time-format';
import type { AgendaEventDeviationRow, AgendaEventRow } from '@/types/agenda-events';
import type { LessonAgreementWithStudent } from '@/types/lesson-agreements';
import { findAgreementsForClass } from './agendaEventLookup';
import type { NoLessonPeriod } from './noLessonPeriod';
import { appendRecurringAgendaEvents } from './recurringAgendaEvents';

function findClassTimetableAgreement(
	agreementsMap: Map<string, LessonAgreementWithStudent>,
	classId: string,
	ev: { start_date: string; recurring_end_date: string | null },
): LessonAgreementWithStudent | null {
	const match = agreementsMap.get(classId) ?? findAgreementsForClass(agreementsMap.values(), classId)[0] ?? null;
	if (!match) return null;
	return {
		...match,
		start_date: ev.start_date,
		end_date: ev.recurring_end_date,
	};
}

export type { NoLessonPeriod } from './noLessonPeriod';

/**
 * Generate calendar events from agenda_events (manual events). Uses lessonHelpers for recurrence.
 */
export function generateAgendaEvents(
	agendaEvents: AgendaEventRow[],
	rangeStart: Date,
	rangeEnd: Date,
	deviationsByEventId: Map<string, Map<string, AgendaEventDeviationRow>>,
	recurringByEventId?: Map<string, AgendaEventDeviationRow[]>,
	agreementsMap?: Map<string, LessonAgreementWithStudent>,
	noLessonPeriods?: NoLessonPeriod[],
	schoolYearBounds: SchoolYearBounds = APP_SETTINGS_BOOTSTRAP.school_year,
): CalendarEvent[] {
	const events: CalendarEvent[] = [];

	for (const ev of agendaEvents) {
		const eventDeviations = deviationsByEventId.get(ev.id);
		const recurringList = recurringByEventId?.get(ev.id) ?? [];
		const isLessonEvent = ev.source_type === 'scheduled_class' && !!ev.source_id;
		const agreement =
			isLessonEvent && agreementsMap && ev.source_id
				? findClassTimetableAgreement(agreementsMap, ev.source_id, ev)
				: null;

		if (!ev.recurring || !ev.recurring_frequency) {
			pushSingleAgendaEvent(events, ev, rangeStart, rangeEnd, isLessonEvent, eventDeviations);
			continue;
		}

		appendRecurringAgendaEvents(
			ev,
			events,
			rangeStart,
			rangeEnd,
			eventDeviations,
			recurringList,
			agreement,
			isLessonEvent,
			ev.source_type === 'scheduled_class',
			noLessonPeriods,
			schoolYearBounds,
		);
	}

	return events;
}

function singleEventHasTimeOrDateChange(deviation: AgendaEventDeviationRow, isCancelled: boolean): boolean {
	if (isCancelled) return false;
	return (
		deviation.actual_date !== deviation.original_date ||
		hasTimeChange(deviation.actual_start_time, deviation.original_start_time)
	);
}

function resolveSingleEventDurationMs(ev: AgendaEventRow): number {
	if (ev.end_time == null) return 60 * 60 * 1000;
	const endAt = new Date(`${ev.end_date ?? ev.start_date}T${ev.end_time}`);
	const startAt = new Date(`${ev.start_date}T${ev.start_time}`);
	return endAt.getTime() - startAt.getTime();
}

function resolveBaseSingleEventEnd(ev: AgendaEventRow, start: Date): Date {
	if (ev.end_time) return new Date(`${ev.end_date ?? ev.start_date}T${ev.end_time}`);
	return addMinutes(start, 60);
}

function resolveSingleEventBounds(
	ev: AgendaEventRow,
	deviation: AgendaEventDeviationRow | undefined,
	isCancelled: boolean,
): { start: Date; end: Date } {
	if (!deviation || isCancelled) {
		const start = new Date(`${ev.start_date}T${ev.start_time}`);
		return { start, end: resolveBaseSingleEventEnd(ev, start) };
	}
	const start = new Date(`${deviation.actual_date}T${deviation.actual_start_time}`);
	return { start, end: new Date(start.getTime() + Math.max(resolveSingleEventDurationMs(ev), 60_000)) };
}

function resolveSingleEventPresentation(ev: AgendaEventRow, deviation: AgendaEventDeviationRow | undefined) {
	if (!deviation) {
		return {
			title: ev.title,
			color: ev.color ?? null,
			deviationId: undefined as string | undefined,
			isCancelled: false,
			isDeviation: false,
			hasTimeOrDateChange: false,
			originalDate: undefined as string | undefined,
			originalStartTime: undefined as string | undefined,
			cancellationType: undefined as CalendarEvent['resource']['cancellationType'],
			needsReschedule: false,
		};
	}
	const isCancelled = !!deviation.is_cancelled;
	return {
		title: deviation.title ?? ev.title,
		color: deviation.color ?? ev.color ?? null,
		deviationId: deviation.id,
		isCancelled,
		isDeviation: !isCancelled,
		hasTimeOrDateChange: singleEventHasTimeOrDateChange(deviation, isCancelled),
		originalDate: deviation.original_date,
		originalStartTime: deviation.original_start_time,
		cancellationType: deviation.cancellation_type ?? undefined,
		needsReschedule: deviation.needs_reschedule ?? false,
	};
}

function buildSingleAgendaCalendarEvent(
	ev: AgendaEventRow,
	deviation: AgendaEventDeviationRow | undefined,
	isLessonEvent: boolean,
	start: Date,
	end: Date,
): CalendarEvent {
	const presentation = resolveSingleEventPresentation(ev, deviation);
	return {
		title: presentation.title,
		start,
		end,
		resource: {
			type: 'agenda',
			agreementId: ev.source_id ?? ev.id,
			eventId: ev.id,
			deviationId: presentation.deviationId,
			studentName: presentation.title,
			lessonTypeName: presentation.title,
			lessonTypeColor: presentation.color,
			lessonTypeIcon: null,
			isDeviation: presentation.isDeviation,
			hasTimeOrDateChange: presentation.hasTimeOrDateChange,
			isCancelled: presentation.isCancelled,
			isRecurring: false,
			isGroupLesson: false,
			originalDate: presentation.originalDate,
			originalStartTime: presentation.originalStartTime,
			sourceType: ev.source_type,
			color: presentation.color,
			isLesson: isLessonEvent,
			cancellationType: presentation.cancellationType,
			needsReschedule: presentation.needsReschedule,
		},
	};
}

function pushSingleAgendaEvent(
	events: CalendarEvent[],
	ev: AgendaEventRow,
	rangeStart: Date,
	rangeEnd: Date,
	isLessonEvent: boolean,
	eventDeviations?: Map<string, AgendaEventDeviationRow>,
): void {
	const deviation = eventDeviations?.get(ev.start_date);
	const isCancelled = !!deviation?.is_cancelled;
	const { start, end } = resolveSingleEventBounds(ev, deviation, isCancelled);
	if (start < rangeStart || start > rangeEnd) return;
	events.push(buildSingleAgendaCalendarEvent(ev, deviation, isLessonEvent, start, end));
}
