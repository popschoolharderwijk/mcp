import { describe, expect, it } from 'bun:test';
import {
	countRemainingLessonWeeks,
	countWholeWeeksInRange,
	listWholeWeekMondaysInRange,
	snapNoLessonPeriodToWholeWeeks,
} from '../../../src/lib/billing/lessonWeeksCheckHelpers';

describe('snapNoLessonPeriodToWholeWeeks', () => {
	it('moves a Saturday start to the following Monday, not the week before', () => {
		expect(snapNoLessonPeriodToWholeWeeks('2026-10-17', '2026-10-25')).toEqual({
			start_date: '2026-10-19',
			end_date: '2026-10-25',
		});
	});

	it('keeps dates that already fall on Monday and Sunday', () => {
		expect(snapNoLessonPeriodToWholeWeeks('2026-12-21', '2027-01-03')).toEqual({
			start_date: '2026-12-21',
			end_date: '2027-01-03',
		});
	});

	it('shrinks Christmas starting on Saturday to two whole weeks', () => {
		expect(snapNoLessonPeriodToWholeWeeks('2026-12-19', '2027-01-03')).toEqual({
			start_date: '2026-12-21',
			end_date: '2027-01-03',
		});
	});

	it('yields an inverted range when no full week fits inside', () => {
		expect(snapNoLessonPeriodToWholeWeeks('2026-12-23', '2026-12-24')).toEqual({
			start_date: '2026-12-28',
			end_date: '2026-12-20',
		});
	});
});

describe('countWholeWeeksInRange', () => {
	it('counts only full Monday–Sunday weeks inside September–July', () => {
		// First full week Mon 2026-09-07 … Sun 2026-09-13; last Mon 2027-07-26 … Sun 2027-08-01 is outside Jul 31.
		// Last full week ending on/before 2027-07-31: Mon 2027-07-19 … Sun 2027-07-25.
		expect(countWholeWeeksInRange('2026-09-01', '2027-07-31')).toBe(46);
		expect(listWholeWeekMondaysInRange('2026-09-01', '2027-07-31')[0]).toBe('2026-09-07');
		expect(listWholeWeekMondaysInRange('2026-09-01', '2027-07-31').at(-1)).toBe('2027-07-19');
	});

	it('returns 0 when the range is shorter than one full week', () => {
		expect(countWholeWeeksInRange('2026-09-01', '2026-09-06')).toBe(0);
	});

	it('counts one week for official autumn holiday starting Saturday', () => {
		expect(countWholeWeeksInRange('2026-10-17', '2026-10-25')).toBe(1);
	});
});

describe('countRemainingLessonWeeks', () => {
	it('subtracts Christmas whole weeks from the school year', () => {
		const schoolWeeks = countWholeWeeksInRange('2026-09-01', '2027-07-31');
		const remaining = countRemainingLessonWeeks({
			schoolStart: '2026-09-01',
			schoolEnd: '2027-07-31',
			periods: [{ start_date: '2026-12-21', end_date: '2027-01-03' }],
		});
		expect(countWholeWeeksInRange('2026-12-21', '2027-01-03')).toBe(2);
		expect(remaining).toBe(schoolWeeks - 2);
	});

	it('does not double-count overlapping no-lesson periods', () => {
		const remaining = countRemainingLessonWeeks({
			schoolStart: '2026-09-01',
			schoolEnd: '2027-07-31',
			periods: [
				{ start_date: '2026-12-21', end_date: '2027-01-03' },
				{ start_date: '2026-12-21', end_date: '2026-12-27' },
			],
		});
		const withoutOverlap = countRemainingLessonWeeks({
			schoolStart: '2026-09-01',
			schoolEnd: '2027-07-31',
			periods: [{ start_date: '2026-12-21', end_date: '2027-01-03' }],
		});
		expect(remaining).toBe(withoutOverlap);
	});

	it('is independent of the configured lesson_weeks setting', () => {
		const remaining = countRemainingLessonWeeks({
			schoolStart: '2026-09-01',
			schoolEnd: '2027-07-31',
			periods: [],
		});
		expect(remaining).toBe(46);
	});

	it('subtracts one week for a Saturday–Sunday autumn holiday', () => {
		const schoolWeeks = countWholeWeeksInRange('2026-09-01', '2027-07-31');
		const remaining = countRemainingLessonWeeks({
			schoolStart: '2026-09-01',
			schoolEnd: '2027-07-31',
			periods: [{ start_date: '2026-10-17', end_date: '2026-10-25' }],
		});
		expect(remaining).toBe(schoolWeeks - 1);
	});
});
