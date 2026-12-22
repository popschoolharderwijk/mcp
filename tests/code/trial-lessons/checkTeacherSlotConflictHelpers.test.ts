import { describe, expect, it } from 'bun:test';
import {
	type AgendaEventForConflictCheck,
	isTeacherSlotTaken,
	participantEventIds,
} from '../../../supabase/functions/schedule-trial-lesson/checkTeacherSlotConflict';

function nonRecurringEvent(
	overrides: Partial<AgendaEventForConflictCheck> & Pick<AgendaEventForConflictCheck, 'start_date'>,
): AgendaEventForConflictCheck {
	return {
		end_date: overrides.end_date ?? overrides.start_date,
		start_time: '10:00:00',
		end_time: '11:00:00',
		is_all_day: false,
		recurring: false,
		recurring_frequency: null,
		recurring_end_date: null,
		...overrides,
	};
}

describe('isTeacherSlotTaken', () => {
	it('detects overlapping manual agenda appointments', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'10:00',
				'10:30',
				[nonRecurringEvent({ start_date: '2026-09-07', start_time: '10:00:00', end_time: '11:00:00' })],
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
				[
					nonRecurringEvent({
						start_date: '2026-09-07',
						start_time: '00:00:00',
						end_time: null,
						is_all_day: true,
					}),
				],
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
						cancelled_at: null,
					},
				],
			),
		).toBe(true);
	});

	it('detects overlapping occupying scheduled classes on that weekday', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'09:00',
				'09:30',
				[],
				[],
				[
					{
						id: 'class-1',
						day_of_week: 1,
						start_time: '09:00:00',
						start_date: '2026-01-01',
						end_date: null,
						duration_minutes: 60,
						class_status: 'active',
					},
				],
			),
		).toBe(true);
	});

	it('ignores the scheduled class being edited when checking occupancy', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'09:00',
				'09:30',
				[],
				[],
				[
					{
						id: 'class-1',
						day_of_week: 1,
						start_time: '09:00:00',
						start_date: '2026-01-01',
						end_date: null,
						duration_minutes: 60,
						class_status: 'active',
					},
				],
				'class-1',
			),
		).toBe(false);
	});

	it('ignores cancelled trials and non-overlapping appointments', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-07',
				'09:00',
				'09:30',
				[nonRecurringEvent({ start_date: '2026-09-07', start_time: '10:00:00', end_time: '11:00:00' })],
				[
					{
						scheduled_date: '2026-09-07',
						scheduled_start_time: '09:00:00',
						duration_minutes: 30,
						cancelled_at: '2026-09-06T12:00:00.000Z',
					},
				],
				[
					{
						id: 'class-2',
						day_of_week: 2,
						start_time: '09:00:00',
						start_date: '2026-01-01',
						end_date: null,
						duration_minutes: 60,
						class_status: 'active',
					},
				],
			),
		).toBe(false);
	});

	it('detects multi-day agenda blocks that started before the slot date', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-08',
				'10:00',
				'10:30',
				[
					nonRecurringEvent({
						start_date: '2026-09-07',
						end_date: '2026-09-09',
						start_time: '09:00:00',
						end_time: '12:00:00',
					}),
				],
				[],
			),
		).toBe(true);
	});

	it('detects weekly recurring agenda blocks on matching weekdays', () => {
		expect(
			isTeacherSlotTaken(
				'2026-09-14',
				'10:00',
				'10:30',
				[
					{
						start_date: '2026-09-07',
						end_date: null,
						start_time: '10:00:00',
						end_time: '11:00:00',
						is_all_day: false,
						recurring: true,
						recurring_frequency: 'weekly',
						recurring_end_date: null,
					},
				],
				[],
			),
		).toBe(true);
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
