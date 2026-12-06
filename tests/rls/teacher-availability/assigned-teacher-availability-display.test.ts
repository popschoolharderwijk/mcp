/**
 * Linked students may SELECT teacher_availability (+ rooms) for room labels on /my-trial.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { resolveAgreementRoomLabel } from '../../../src/lib/email/sendAgreementCreatedMailsHelpers';
import { createClientAs } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { ROOM_NAMES, SEED_TRIAL_LESSONS, TEACHER_AVAILABILITY } from '../seed-data-constants';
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

describe('teacher_availability SELECT for linked students', () => {
	it('student-001 sees Eve slots including Monday Studio and cannot see Jack', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const eveSlots = unwrap(
			await db
				.from('teacher_availability')
				.select('day_of_week, start_time, end_time, rooms(name)')
				.eq('teacher_user_id', eveId()),
		);
		expect(eveSlots).toHaveLength(TEACHER_AVAILABILITY.TEACHER_EVE);
		const monday = eveSlots.find((row) => row.day_of_week === 1);
		expect(monday).toEqual({
			day_of_week: 1,
			start_time: '09:00:00',
			end_time: '17:00:00',
			rooms: { name: ROOM_NAMES.STUDIO },
		});

		const jackSlots = unwrap(
			await db.from('teacher_availability').select('teacher_user_id').eq('teacher_user_id', jackId()),
		);
		expect(jackSlots).toHaveLength(0);
	});

	it('seed trial for student-001 resolves room label Studio from teacher_availability', async () => {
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
				.from('teacher_availability')
				.select('day_of_week, start_time, end_time, rooms(name)')
				.eq('teacher_user_id', trial.teacher_user_id)
				.eq('day_of_week', dayOfWeek),
		);
		expect(
			resolveAgreementRoomLabel(
				slots.map((row) => ({
					start_time: row.start_time,
					end_time: row.end_time,
					room_name: Array.isArray(row.rooms) ? (row.rooms[0]?.name ?? null) : (row.rooms?.name ?? null),
				})),
				trial.scheduled_start_time,
			),
		).toBe(ROOM_NAMES.STUDIO);
	});
});
