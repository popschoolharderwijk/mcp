import type { CalendarEvent } from '@/components/agenda/types';

/**
 * Whether drag/resize/cancel must ask single vs series scope.
 * Scheduled class lessons are always series occurrences; other sources only when recurring.
 */
export function needsRecurrenceChoice(event: CalendarEvent): boolean {
	const { isDeviation, deviationId, isRecurring, sourceType } = event.resource;
	if (isDeviation && deviationId && isRecurring === false) return false;
	if (sourceType === 'scheduled_class') return true;
	return Boolean(isRecurring);
}
