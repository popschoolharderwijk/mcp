/**
 * Students read linked teachers' availability + room via assigned_teacher_availability_display
 * (not teacher_availability RLS).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { resolveAgreementRoomLabel } from '../../../src/lib/email/sendAgreementCreatedMailsHelpers';
import { createClientAs } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { ROOM_NAMES, SEED_TRIAL_LESSONS } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const eveId = () => fixtures.requireUserId(TestUsers.TEACHER_EVE);
const jackId = () => fixtures.requireUserId(TestUsers.TEACHER_JACK);

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

describe('assigned_teacher_availability_display', () => {
	it('student-001 sees Eve Monday Studio and cannot see unlinked Jack slots', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const eveMonday = unwrap(
			await db
				.from('assigned_teacher_availability_display')
				.select('day_of_week, start_time, end_time, room_name')
				.eq('teacher_user_id', eveId())
				.eq('day_of_week', 1),
		);
		expect(eveMonday).toEqual([
			{
				day_of_week: 1,
				start_time: '09:00:00',
				end_time: '17:00:00',
				room_name: ROOM_NAMES.STUDIO,
			},
		]);

		const jackSlots = unwrap(
			await db
				.from('assigned_teacher_availability_display')
				.select('teacher_user_id')
				.eq('teacher_user_id', jackId()),
		);
		expect(jackSlots).toHaveLength(0);
	});

	it('seed trial for student-001 resolves room label Studio from the display view', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const trial = unwrapSingleRow(
			await db
				.from('trial_lessons')
				.select('teacher_user_id, scheduled_date, scheduled_start_time')
				.eq('id', SEED_TRIAL_LESSONS.STUDENT_001_EVE)
				.single(),
		);
		expect(trial.teacher_user_id).toBe(eveId());

		const dayOfWeek = new Date(`${trial.scheduled_date}T12:00:00`).getDay();
		const slots = unwrap(
			await db
				.from('assigned_teacher_availability_display')
				.select('day_of_week, start_time, end_time, room_name')
				.eq('teacher_user_id', trial.teacher_user_id)
				.eq('day_of_week', dayOfWeek),
		);
		expect(
			resolveAgreementRoomLabel(
				slots.map((row) => ({
					start_time: row.start_time,
					end_time: row.end_time,
					room_name: row.room_name,
				})),
				trial.scheduled_start_time,
			),
		).toBe(ROOM_NAMES.STUDIO);
	});
});
