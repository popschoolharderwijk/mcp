import { describe, expect, it } from 'bun:test';
import { UNKNOWN_ROOM_LABEL } from '../../../src/lib/email/sendAgreementCreatedMailsHelpers';
import {
	groupAvailabilityByTeacher,
	resolveTrialRoomName,
} from '../../../src/lib/trial-lessons/trialLessonRoomHelpers';

describe('resolveTrialRoomName', () => {
	it('picks the availability room that covers the trial start time', () => {
		const availability = groupAvailabilityByTeacher([
			{
				teacher_user_id: 'tea-1',
				day_of_week: 1,
				start_time: '09:00',
				end_time: '12:00',
				rooms: { name: 'Studio' },
			},
			{
				teacher_user_id: 'tea-1',
				day_of_week: 1,
				start_time: '13:00',
				end_time: '17:00',
				rooms: { name: 'Drumlokaal' },
			},
		]);

		expect(
			resolveTrialRoomName(
				{
					teacher_user_id: 'tea-1',
					scheduled_date: '2026-03-02',
					scheduled_start_time: '14:00:00',
				},
				availability,
			),
		).toBe('Drumlokaal');
	});

	it('returns the unknown-room label when no availability covers the slot', () => {
		expect(
			resolveTrialRoomName(
				{
					teacher_user_id: 'tea-1',
					scheduled_date: '2026-03-02',
					scheduled_start_time: '14:00:00',
				},
				new Map(),
			),
		).toBe(UNKNOWN_ROOM_LABEL);
	});
});
