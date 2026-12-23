import { describe, expect, it } from 'bun:test';
import {
	formatLessonFormAgeRange,
	formatLessonFormParticipants,
	formatLessonFormPlaceCount,
	formatLessonFormPlanning,
} from '../../../src/lib/lesson-forms/lessonFormDisplayHelpers';

describe('formatLessonFormParticipants', () => {
	it('shows a single number when min and max are equal', () => {
		expect(formatLessonFormParticipants(2, 2)).toBe('2');
	});

	it('shows a range when min and max differ', () => {
		expect(formatLessonFormParticipants(6, 10)).toBe('6–10');
	});
});

describe('formatLessonFormPlaceCount', () => {
	it('uses the singular noun for a single place', () => {
		expect(formatLessonFormPlaceCount(1, 1)).toBe('1 plaats');
	});

	it('uses the plural noun for a fixed group size', () => {
		expect(formatLessonFormPlaceCount(2, 2)).toBe('2 plaatsen');
	});

	it('uses the plural noun for a participant range', () => {
		expect(formatLessonFormPlaceCount(6, 10)).toBe('6–10 plaatsen');
	});
});

describe('formatLessonFormAgeRange', () => {
	it('returns all ages when both bounds are empty', () => {
		expect(formatLessonFormAgeRange(null, null)).toBe('Alle leeftijden');
	});

	it('returns an open lower bound', () => {
		expect(formatLessonFormAgeRange(21, null)).toBe('vanaf 21 jaar');
	});

	it('returns an open upper bound', () => {
		expect(formatLessonFormAgeRange(null, 12)).toBe('t/m 12 jaar');
	});

	it('returns a closed range with a decimal comma', () => {
		expect(formatLessonFormAgeRange(4.5, 6)).toBe('4,5–6 jaar');
	});
});

describe('formatLessonFormPlanning', () => {
	it('includes the series length for a fixed series', () => {
		expect(formatLessonFormPlanning('fixed_series', 8)).toBe('Reeks · 8');
	});

	it('omits the series length when it is missing', () => {
		expect(formatLessonFormPlanning('fixed_series', null)).toBe('Reeks');
	});
});
