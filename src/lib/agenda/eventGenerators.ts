import type { CalendarEvent } from '@/components/agenda/types';
import type { SchoolYearBounds } from '@/lib/billing/schoolYear';
import { addMinutes } from '@/lib/date/date-format';
import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import { normalizeTime } from '@/lib/time/time-format';
import type { AgendaEventDeviationRow, AgendaEventRow } from '@/types/agenda-events';
import type { LessonAgreementWithStudent } from '@/types/lesson-agreements';
import type { NoLessonPeriod } from './noLessonPeriod';
import { appendRecurringAgendaEvents } from './recurringAgendaEvents';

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
		const isLessonEvent = ev.source_type === 'lesson_agreement' && !!ev.source_id;
		const agreement = isLessonEvent && agreementsMap ? agreementsMap.get(ev.source_id as string) : null;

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
			agreement ?? null,
			isLessonEvent,
			ev.source_type === 'lesson_agreement' || ev.source_type === 'lesson_group',
			noLessonPeriods,
			schoolYearBounds,
		);
	}

	return events;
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
	const isCancelled = Boolean(deviation?.is_cancelled);
	const hasTimeOrDateChange = Boolean(
		deviation &&
			!isCancelled &&
			(deviation.actual_date !== deviation.original_date ||
				normalizeTime(deviation.actual_start_time) !== normalizeTime(deviation.original_start_time)),
	);

	const displayDate = !isCancelled && deviation ? deviation.actual_date : ev.start_date;
	const displayStartTime = !isCancelled && deviation ? deviation.actual_start_time : ev.start_time;
	const start = new Date(`${displayDate}T${displayStartTime}`);
	const durationMs =
		ev.end_time != null
			? new Date(`${ev.end_date ?? ev.start_date}T${ev.end_time}`).getTime() -
				new Date(`${ev.start_date}T${ev.start_time}`).getTime()
			: 60 * 60 * 1000;
	const end =
		!isCancelled && deviation
			? new Date(start.getTime() + Math.max(durationMs, 60_000))
			: ev.end_time
				? new Date(`${ev.end_date ?? ev.start_date}T${ev.end_time}`)
				: addMinutes(start, 60);

	if (start < rangeStart || start > rangeEnd) return;
	events.push({
		title: deviation?.title ?? ev.title,
		start,
		end,
		resource: {
			type: 'agenda',
			agreementId: ev.source_id ?? ev.id,
			eventId: ev.id,
			deviationId: deviation?.id,
			studentName: deviation?.title ?? ev.title,
			lessonTypeName: deviation?.title ?? ev.title,
			lessonTypeColor: deviation?.color ?? ev.color ?? null,
			lessonTypeIcon: null,
			isDeviation: Boolean(deviation) && !isCancelled,
			hasTimeOrDateChange,
			isCancelled,
			isRecurring: false,
			isGroupLesson: false,
			originalDate: deviation ? ev.start_date : undefined,
			originalStartTime: deviation ? ev.start_time : undefined,
			sourceType: ev.source_type,
			color: deviation?.color ?? ev.color ?? null,
			isLesson: isLessonEvent,
			cancellationType: deviation?.cancellation_type ?? undefined,
			needsReschedule: deviation?.needs_reschedule ?? false,
		},
	});
}
