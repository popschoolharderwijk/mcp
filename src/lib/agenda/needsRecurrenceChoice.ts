import type { CalendarEvent } from '@/components/agenda/types';

/**
 * Whether drag/resize/cancel must ask single vs series scope.
 * Lesson agreements/groups are always series occurrences; other sources only when recurring.
 */
export function needsRecurrenceChoice(event: CalendarEvent): boolean {
	const { isDeviation, deviationId, isRecurring, sourceType } = event.resource;
	if (isDeviation && deviationId && isRecurring === false) return false;
	if (sourceType === 'lesson_agreement' || sourceType === 'lesson_group') return true;
	return Boolean(isRecurring);
}
