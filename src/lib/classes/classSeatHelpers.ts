import { addDaysToDateStr } from '@/lib/date/date-format';

/** Peak overlapping agreements on any calendar day. Sequential seats on one class do not stack. */
export function peakOverlappingClassSeats(
	agreements: ReadonlyArray<{ start_date: string; end_date: string | null }>,
): number {
	const events: { date: string; delta: number }[] = [];
	for (const agreement of agreements) {
		events.push({ date: agreement.start_date, delta: 1 });
		if (agreement.end_date) {
			events.push({ date: addDaysToDateStr(agreement.end_date, 1), delta: -1 });
		}
	}
	events.sort((left, right) => left.date.localeCompare(right.date) || left.delta - right.delta);
	let current = 0;
	let peak = 0;
	for (const event of events) {
		current += event.delta;
		if (current > peak) peak = current;
	}
	return peak;
}

export function classHasFreeSeat(peakSeats: number, maxParticipants: number): boolean {
	return peakSeats < maxParticipants;
}
