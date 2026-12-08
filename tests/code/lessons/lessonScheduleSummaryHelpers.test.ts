import { describe, expect, it } from 'bun:test';
import {
	buildAgreementLessonAgendaFocus,
	formatLessonDurationLabel,
	formatRecurringLessonSlotLabel,
	pickAgendaSeriesByStartTime,
	resolveNearestLessonOccurrenceDate,
} from '../../../src/lib/lessons/lessonScheduleSummaryHelpers';

describe('lessonScheduleSummaryHelpers', () => {
	it('formats duration and recurring slot labels', () => {
		expect(formatLessonDurationLabel(45)).toBe('45 min');
		expect(formatLessonDurationLabel(null)).toBeNull();
		expect(formatRecurringLessonSlotLabel(1, '14:30:00')).toBe('Maandag om 14:30');
	});

	it('resolves the nearest occurrence on or after fromDate within the period', () => {
		expect(
			resolveNearestLessonOccurrenceDate({
				dayOfWeek: 1,
				frequency: 'weekly',
				startDate: '2026-01-01',
				endDate: '2026-12-31',
				fromDate: '2026-03-10',
			}),
		).toBe('2026-03-16');
	});

	it('returns today when fromDate is already the lesson weekday', () => {
		expect(
			resolveNearestLessonOccurrenceDate({
				dayOfWeek: 2,
				frequency: 'weekly',
				startDate: '2026-01-01',
				endDate: null,
				fromDate: '2026-03-10',
			}),
		).toBe('2026-03-10');
	});

	it('returns null when the next occurrence falls after the end date', () => {
		expect(
			resolveNearestLessonOccurrenceDate({
				dayOfWeek: 1,
				frequency: 'weekly',
				startDate: '2026-01-01',
				endDate: '2026-03-09',
				fromDate: '2026-03-10',
			}),
		).toBeNull();
	});

	it('keeps biweekly phase on the first weekday on or after startDate', () => {
		expect(
			resolveNearestLessonOccurrenceDate({
				dayOfWeek: 1,
				frequency: 'biweekly',
				startDate: '2026-10-24',
				endDate: '2027-06-08',
				fromDate: '2026-12-08',
			}),
		).toBe('2026-12-21');
	});

	it('builds agenda focus from the linked series so biweekly phase and time match the calendar', () => {
		expect(
			buildAgreementLessonAgendaFocus({
				dayOfWeek: 1,
				frequency: 'weekly',
				startDate: '2026-12-01',
				endDate: null,
				startTime: '10:00:00',
				fromDate: '2026-12-08',
				agendaEvent: {
					id: 'event-1',
					start_date: '2026-10-24',
					start_time: '14:00:00',
					recurring_frequency: 'biweekly',
					recurring_end_date: '2027-06-08',
				},
			}),
		).toEqual({
			focusDate: '2026-12-21',
			focusStartTime: '14:00:00',
			focusEventId: 'event-1',
		});
	});

	it('omits focusEventId when the series has no event id', () => {
		expect(
			buildAgreementLessonAgendaFocus({
				dayOfWeek: 1,
				frequency: 'biweekly',
				startDate: '2026-10-24',
				endDate: null,
				startTime: '14:00:00',
				fromDate: '2026-12-08',
				agendaEvent: {
					id: '',
					start_date: '2026-10-24',
					start_time: '14:00:00',
					recurring_frequency: 'biweekly',
					recurring_end_date: null,
				},
			}),
		).toEqual({
			focusDate: '2026-12-21',
			focusStartTime: '14:00:00',
			focusEventId: null,
		});
	});

	it('picks the recurring series whose start time matches the agreement slot', () => {
		expect(
			pickAgendaSeriesByStartTime(
				[
					{
						id: 'morning',
						start_date: '2026-10-26',
						start_time: '10:00:00',
						recurring_frequency: 'weekly',
						recurring_end_date: null,
					},
					{
						id: 'band',
						start_date: '2026-10-26',
						start_time: '14:00:00',
						recurring_frequency: 'biweekly',
						recurring_end_date: null,
					},
				],
				'14:00',
			)?.id,
		).toBe('band');
	});
});
