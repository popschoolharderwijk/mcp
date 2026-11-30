import { describe, expect, it } from 'bun:test';
import {
	isTeacherSlotTaken,
	participantEventIds,
} from '../../../supabase/functions/schedule-trial-lesson/checkTeacherSlotConflict';

describe('isTeacherSlotTaken', () => {
	it('detects overlapping manual agenda appointments', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'10:00',
				'10:30',
				[
					{
						start_date: '2026-09-07',
						start_time: '10:00:00',
						end_time: '11:00:00',
						is_all_day: false,
					},
				],
				[],
			),
		).toBe(true);
	});

	it('detects all-day agenda appointments on the same date', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'10:00',
				'10:30',
				[{ start_date: '2026-09-07', start_time: '00:00:00', end_time: null, is_all_day: true }],
				[],
			),
		).toBe(true);
	});

	it('detects overlapping scheduled trials', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'14:00',
				'14:30',
				[],
				[
					{
						scheduled_date: '2026-09-07',
						scheduled_start_time: '14:15:00',
						duration_minutes: 30,
						status: 'scheduled',
					},
				],
			),
		).toBe(true);
	});

	it('detects overlapping active lesson agreements on that weekday', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'09:00',
				'09:30',
				[],
				[],
				[
					{
						day_of_week: 1,
						start_time: '09:00:00',
						start_date: '2026-01-01',
						end_date: null,
						duration_minutes: 60,
					},
				],
			),
		).toBe(true);
	});

	it('ignores cancelled trials and non-overlapping appointments', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'09:00',
				'09:30',
				[
					{
						start_date: '2026-09-07',
						start_time: '10:00:00',
						end_time: '11:00:00',
						is_all_day: false,
					},
				],
				[
					{
						scheduled_date: '2026-09-07',
						scheduled_start_time: '09:00:00',
						duration_minutes: 30,
						status: 'cancelled',
					},
				],
				[
					{
						day_of_week: 2,
						start_time: '09:00:00',
						start_date: '2026-01-01',
						end_date: null,
						duration_minutes: 60,
					},
				],
			),
		).toBe(false);
	});
});

describe('participantEventIds', () => {
	it('deduplicates participant event ids', () => {
		expect(participantEventIds([{ event_id: 'ev-1' }, { event_id: 'ev-1' }, { event_id: 'ev-2' }])).toEqual([
			'ev-1',
			'ev-2',
		]);
	});
});
