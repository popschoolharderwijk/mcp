import { describe, expect, it } from 'bun:test';
import {
	agendaEventMayTouchDate,
	agendaEventOccursOnDate,
	recurringFrequencyOccursOnDate,
} from '../../../src/lib/agenda/agendaEventOccurrenceHelpers';

describe('recurringFrequencyOccursOnDate', () => {
	it('includes every day for daily frequency', () => {
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'daily', '2026-09-08')).toBe(true);
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'daily', '2026-09-10')).toBe(true);
	});

	it('includes only the same weekday for weekly frequency', () => {
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'weekly', '2026-09-14')).toBe(true);
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'weekly', '2026-09-08')).toBe(false);
	});

	it('includes every other week for biweekly frequency', () => {
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'biweekly', '2026-09-07')).toBe(true);
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'biweekly', '2026-09-14')).toBe(false);
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'biweekly', '2026-09-21')).toBe(true);
	});

	it('includes matching day-of-month for monthly frequency regardless of weekday', () => {
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'monthly', '2026-10-07')).toBe(true);
		expect(recurringFrequencyOccursOnDate('2026-09-07', null, 'monthly', '2026-10-14')).toBe(false);
	});
});

describe('agendaEventOccursOnDate', () => {
	it('includes intermediate days of a multi-day non-recurring block', () => {
		expect(
			agendaEventOccursOnDate(
				{
					start_date: '2026-09-07',
					end_date: '2026-09-09',
					recurring: false,
					recurring_frequency: null,
					recurring_end_date: null,
				},
				'2026-09-08',
			),
		).toBe(true);
	});

	it('includes matching weekdays of a weekly recurring block', () => {
		expect(
			agendaEventOccursOnDate(
				{
					start_date: '2026-09-07',
					end_date: null,
					recurring: true,
					recurring_frequency: 'weekly',
					recurring_end_date: null,
				},
				'2026-09-14',
			),
		).toBe(true);
	});

	it('excludes dates after recurring_end_date', () => {
		expect(
			agendaEventOccursOnDate(
				{
					start_date: '2026-09-07',
					end_date: null,
					recurring: true,
					recurring_frequency: 'weekly',
					recurring_end_date: '2026-09-10',
				},
				'2026-09-14',
			),
		).toBe(false);
	});
});

describe('agendaEventMayTouchDate', () => {
	it('keeps multi-day blocks that started before the target date', () => {
		expect(
			agendaEventMayTouchDate(
				{
					start_date: '2026-09-07',
					end_date: '2026-09-09',
					recurring: false,
					recurring_frequency: null,
					recurring_end_date: null,
				},
				'2026-09-08',
			),
		).toBe(true);
	});
});
