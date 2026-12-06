import { supabase } from '@/integrations/supabase/client';
import { addMinutes, formatDateToDb } from '@/lib/date/date-format';
import { normalizeTime, normalizeTimeFromDate } from '@/lib/time/time-format';
import { timeToMinutes } from '@/lib/time/time-range';
import type { AgendaEventSourceType } from '@/types/agenda-events';

export function trialLessonDurationMinutes(startTime: string, endTime: string): number {
	const start = timeToMinutes(startTime);
	const end = timeToMinutes(endTime);
	if (start === null || end === null) return 30;
	return Math.max(1, end - start);
}

/**
 * Map a visible slot duration onto agenda_events.start_date/start_time so stored
 * end stays relative to the series anchor when actual_* differs via a deviation.
 */
export function resolveTrialLessonStoredEnd(
	originalDate: string,
	originalStartTime: string,
	visibleStartTime: string,
	visibleEndTime: string | null,
): { end_date: string; end_time: string | null } {
	if (!visibleEndTime) return { end_date: originalDate, end_time: null };
	const duration = trialLessonDurationMinutes(visibleStartTime, visibleEndTime);
	const end = addMinutes(new Date(`${originalDate}T${normalizeTime(originalStartTime)}`), duration);
	return { end_date: formatDateToDb(end), end_time: normalizeTimeFromDate(end) };
}

/** Keep trial_lessons.scheduled_* aligned with the agenda slot staff see. Returns error message or null. */
export async function syncTrialLessonScheduleFromSlot(params: {
	sourceType: AgendaEventSourceType | null | undefined;
	sourceId: string | null | undefined;
	scheduledDate: string;
	scheduledStartTime: string;
	endTime: string;
}): Promise<string | null> {
	if (params.sourceType !== 'trial_lesson' || !params.sourceId) return null;

	const { error } = await supabase
		.from('trial_lessons')
		.update({
			scheduled_date: params.scheduledDate,
			scheduled_start_time: normalizeTime(params.scheduledStartTime),
			duration_minutes: trialLessonDurationMinutes(params.scheduledStartTime, params.endTime),
		})
		.eq('id', params.sourceId);

	if (error) return 'Proefles-planning bijwerken mislukt';
	return null;
}

/**
 * Cancel a linked trial lesson (cancelled_at hard-deletes the agenda event via trigger).
 * `handled: false` when the event is not a trial; otherwise `error` is set on failure.
 */
export async function cancelLinkedTrialLesson(params: {
	sourceType: AgendaEventSourceType | null | undefined;
	sourceId: string | null | undefined;
}): Promise<{ handled: false } | { handled: true; error: string | null }> {
	if (params.sourceType !== 'trial_lesson' || !params.sourceId) return { handled: false };

	const { error } = await supabase
		.from('trial_lessons')
		.update({ cancelled_at: new Date().toISOString() })
		.eq('id', params.sourceId);

	return { handled: true, error: error ? 'Proefles annuleren mislukt' : null };
}
