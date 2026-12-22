import { describe, expect, it } from 'bun:test';
import { classHasFreeSeat, peakOverlappingClassSeats } from '../../../src/lib/classes/classSeatHelpers';

describe('peakOverlappingClassSeats', () => {
	it('does not stack sequential seats on the same class', () => {
		expect(
			peakOverlappingClassSeats([
				{ start_date: '2026-01-01', end_date: '2026-01-31' },
				{ start_date: '2026-02-01', end_date: null },
			]),
		).toBe(1);
	});

	it('counts seats that overlap on the same calendar day', () => {
		expect(
			peakOverlappingClassSeats([
				{ start_date: '2026-01-01', end_date: '2026-03-01' },
				{ start_date: '2026-02-01', end_date: '2026-04-01' },
			]),
		).toBe(2);
	});

	it('counts a future-start class that has not begun yet', () => {
		expect(
			peakOverlappingClassSeats([
				{ start_date: '2027-09-01', end_date: null },
				{ start_date: '2027-09-01', end_date: null },
			]),
		).toBe(2);
	});
});

describe('classHasFreeSeat', () => {
	it('rejects a class whose peak overlap already fills max', () => {
		expect(classHasFreeSeat(2, 2)).toBe(false);
	});

	it('allows a class whose peak overlap is below max', () => {
		expect(classHasFreeSeat(1, 2)).toBe(true);
	});
});
