import type { CalendarEvent, MergedSlotMember } from '@/components/agenda/types';

/** Members that can be restored to their original lesson slot. */
export function getRevertibleMergedSlotMembers(members: MergedSlotMember[] | undefined): MergedSlotMember[] {
	if (!members?.length) return [];
	return members.filter(
		(member) =>
			Boolean(member.isDeviation || member.hasTimeOrDateChange) &&
			Boolean(member.eventId) &&
			Boolean(member.originalDate),
	);
}

/** One calendar card per scheduled class; occupancy is the class, not per agreement. */
export function mergeSameSlotLessonEvents(events: CalendarEvent[]): CalendarEvent[] {
	return events.toSorted((left, right) => (left.start?.getTime() ?? 0) - (right.start?.getTime() ?? 0));
}
