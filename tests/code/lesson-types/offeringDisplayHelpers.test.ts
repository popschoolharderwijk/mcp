import { describe, expect, it } from 'bun:test';
import {
	formatOfferingAgeRange,
	formatOfferingParticipants,
	formatOfferingPlaceCount,
	formatOfferingPlanning,
} from '../../../src/lib/lesson-types/offeringDisplayHelpers';

describe('formatOfferingParticipants', () => {
	it('shows a single number when min and max are equal', () => {
		expect(formatOfferingParticipants(2, 2)).toBe('2');
	});

	it('shows a range when min and max differ', () => {
		expect(formatOfferingParticipants(6, 10)).toBe('6–10');
	});
});

describe('formatOfferingPlaceCount', () => {
	it('uses the singular noun for a single place', () => {
		expect(formatOfferingPlaceCount(1, 1)).toBe('1 plaats');
	});

	it('uses the plural noun for a fixed group size', () => {
		expect(formatOfferingPlaceCount(2, 2)).toBe('2 plaatsen');
	});

	it('uses the plural noun for a participant range', () => {
		expect(formatOfferingPlaceCount(6, 10)).toBe('6–10 plaatsen');
	});
});

describe('formatOfferingAgeRange', () => {
	it('returns all ages when both bounds are empty', () => {
		expect(formatOfferingAgeRange(null, null)).toBe('Alle leeftijden');
	});

	it('returns an open lower bound', () => {
		expect(formatOfferingAgeRange(21, null)).toBe('vanaf 21 jaar');
	});

	it('returns an open upper bound', () => {
		expect(formatOfferingAgeRange(null, 12)).toBe('t/m 12 jaar');
	});

	it('returns a closed range with a decimal comma', () => {
		expect(formatOfferingAgeRange(4.5, 6)).toBe('4,5–6 jaar');
	});
});

describe('formatOfferingPlanning', () => {
	it('includes the series length for a fixed series', () => {
		expect(formatOfferingPlanning('fixed_series', 8)).toBe('Reeks · 8');
	});

	it('omits the series length when it is missing', () => {
		expect(formatOfferingPlanning('fixed_series', null)).toBe('Reeks');
	});
});
