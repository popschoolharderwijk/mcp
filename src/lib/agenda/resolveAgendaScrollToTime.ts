import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import type { AgendaSetting } from '@/lib/settings/appSettingsTypes';

/** Time-of-day Date for react-big-calendar min/max/scrollToTime. */
function timeOfDay(hours: number, minutes = 0): Date {
	return new Date(0, 0, 0, hours, minutes, 0);
}

function minutesSinceMidnight(date: Date): number {
	return date.getHours() * 60 + date.getMinutes();
}

function clampMinutes(minutes: number, minMinutes: number, maxMinutes: number): number {
	return Math.max(minMinutes, Math.min(maxMinutes, minutes));
}

function fallbackScrollMinutes(now: Date, minMinutes: number, maxMinutes: number, endHour: number): number {
	if (now.getHours() >= endHour) return minMinutes;
	return clampMinutes(minutesSinceMidnight(now), minMinutes, maxMinutes);
}

interface AgendaTimeGrid {
	min: Date;
	max: Date;
	scrollToTime: Date;
}

type AgendaHourBounds = Pick<AgendaSetting, 'start_hour' | 'end_hour'>;

/**
 * Time-grid window + scroll target for react-big-calendar.
 * Extends min when events start before start_hour: RBC scroll math uses an absolute
 * diff against min, so scrollToTime 08:00 with min 09:00 scrolls like 10:00.
 * When `preferredScrollStart` is set (e.g. deep-linked highlight), scroll to that time instead of the earliest event.
 */
export function resolveAgendaTimeGrid(
	events: ReadonlyArray<{ start?: Date | null }>,
	now: Date = new Date(),
	bounds: AgendaHourBounds = APP_SETTINGS_BOOTSTRAP.agenda,
	preferredScrollStart?: Date | null,
): AgendaTimeGrid {
	let earliestMinutes: number | undefined;
	for (const event of events) {
		const start = event.start;
		if (!(start instanceof Date) || Number.isNaN(start.getTime())) continue;
		const minutes = minutesSinceMidnight(start);
		if (earliestMinutes === undefined || minutes < earliestMinutes) earliestMinutes = minutes;
	}

	const preferredMinutes =
		preferredScrollStart instanceof Date && !Number.isNaN(preferredScrollStart.getTime())
			? minutesSinceMidnight(preferredScrollStart)
			: undefined;

	const minHour = Math.min(
		bounds.start_hour,
		...[earliestMinutes, preferredMinutes]
			.filter((minutes): minutes is number => minutes !== undefined)
			.map((minutes) => Math.floor(minutes / 60)),
	);
	const minMinutes = minHour * 60;
	const maxMinutes = bounds.end_hour * 60;

	const scrollMinutes =
		preferredMinutes !== undefined
			? clampMinutes(preferredMinutes, minMinutes, maxMinutes)
			: earliestMinutes === undefined
				? fallbackScrollMinutes(now, minMinutes, maxMinutes, bounds.end_hour)
				: clampMinutes(earliestMinutes, minMinutes, maxMinutes);

	return {
		min: timeOfDay(minHour),
		max: timeOfDay(bounds.end_hour),
		scrollToTime: timeOfDay(Math.floor(scrollMinutes / 60), scrollMinutes % 60),
	};
}
