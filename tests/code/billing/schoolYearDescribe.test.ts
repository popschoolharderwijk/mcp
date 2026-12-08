import { describe, expect, it } from 'bun:test';
import {
	describeMonthlyBillingCaption,
	nonBillingMonthLabels,
	schoolYearOverview,
} from '../../../src/lib/billing/schoolYear';

describe('schoolYearOverview', () => {
	it('returns weekday dates and billing moments for September through July', () => {
		expect(schoolYearOverview({ start_month: 9, end_month: 7 }, new Date('2026-10-15T12:00:00'))).toEqual({
			startLabel: 'dinsdag 1 september 2026',
			endLabel: 'zaterdag 31 juli 2027',
			billingMonths: 11,
			nonBillingMonthsLabel: 'augustus',
			remainingLessonWeeks: 46,
		});
	});

	it('returns weekday dates and billing moments for a full calendar year', () => {
		expect(schoolYearOverview({ start_month: 1, end_month: 12 }, new Date('2026-06-15T12:00:00'))).toEqual({
			startLabel: 'donderdag 1 januari 2026',
			endLabel: 'donderdag 31 december 2026',
			billingMonths: 12,
			nonBillingMonthsLabel: null,
			remainingLessonWeeks: 51,
		});
	});

	it('subtracts whole no-lesson weeks from remaining lesson weeks', () => {
		expect(
			schoolYearOverview({ start_month: 9, end_month: 7 }, new Date('2026-10-15T12:00:00'), [
				{ start_date: '2026-12-21', end_date: '2027-01-03' },
			]).remainingLessonWeeks,
		).toBe(44);
	});

	it('joins multiple non-billing months for the overview label', () => {
		expect(
			schoolYearOverview({ start_month: 9, end_month: 6 }, new Date('2026-10-15T12:00:00')).nonBillingMonthsLabel,
		).toBe('juli en augustus');
	});
});

describe('nonBillingMonthLabels', () => {
	it('returns augustus for September through July', () => {
		expect(nonBillingMonthLabels({ start_month: 9, end_month: 7 })).toEqual(['augustus']);
	});

	it('returns no gap months for a full calendar year', () => {
		expect(nonBillingMonthLabels({ start_month: 1, end_month: 12 })).toEqual([]);
	});

	it('returns july and augustus for September through June', () => {
		expect(nonBillingMonthLabels({ start_month: 9, end_month: 6 })).toEqual(['juli', 'augustus']);
	});
});

describe('describeMonthlyBillingCaption', () => {
	it('includes single non-billing month for September through July', () => {
		expect(describeMonthlyBillingCaption({ start_month: 9, end_month: 7 })).toBe(
			'Maandbedrag (× 11, augustus geen afschrijving)',
		);
	});

	it('omits gap clause when every month is billed', () => {
		expect(describeMonthlyBillingCaption({ start_month: 1, end_month: 12 })).toBe('Maandbedrag (× 12)');
	});

	it('joins multiple gap months with en', () => {
		expect(describeMonthlyBillingCaption({ start_month: 9, end_month: 6 })).toBe(
			'Maandbedrag (× 10, juli en augustus geen afschrijving)',
		);
	});

	it('joins three or more gap months with commas and en', () => {
		expect(describeMonthlyBillingCaption({ start_month: 9, end_month: 5 })).toBe(
			'Maandbedrag (× 9, juni, juli en augustus geen afschrijving)',
		);
	});
});
