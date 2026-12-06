import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { ROOMS, TEACHER_AVAILABILITY } from '../seed-data-constants';
import { TestUsers } from '../test-users';

const aliceTeacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
const bobTeacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_BOB);

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

/**
 * Teacher Availability SELECT permissions:
 *
 * TEACHERS:
 * - Can view their own availability only
 *
 * STAFF/ADMIN/SITE_ADMIN:
 * - Can view all availability
 *
 * STUDENTS:
 * - Can view availability of teachers linked via agreement or active trial
 *
 * USERS WITHOUT ROLE:
 * - Cannot view any availability
 */
describe('RLS: teacher_availability SELECT', () => {
	it('site_admin sees all availability', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const data = unwrap(await db.from('teacher_availability').select('*'));

		expect(data).toHaveLength(TEACHER_AVAILABILITY.TOTAL);
		expect(data.filter((row) => row.room_id !== null)).toHaveLength(TEACHER_AVAILABILITY.WITH_ROOM);
	});

	it('admin sees all availability', async () => {
		const db = await createClientAs(TestUsers.ADMIN_ONE);

		const data = unwrap(await db.from('teacher_availability').select('*'));

		expect(data).toHaveLength(TEACHER_AVAILABILITY.TOTAL);
	});

	it('staff sees all availability', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const data = unwrap(await db.from('teacher_availability').select('*'));

		expect(data).toHaveLength(TEACHER_AVAILABILITY.TOTAL);
	});

	it('teacher can see only their own availability', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const data = unwrap(await db.from('teacher_availability').select('*'));

		expect(data).toHaveLength(TEACHER_AVAILABILITY.TEACHER_ALICE);
		expect(data.every((a) => a.teacher_user_id === aliceTeacherUserId)).toBe(true);
		expect(data).toContainEqual(
			expect.objectContaining({
				teacher_user_id: aliceTeacherUserId,
				day_of_week: 1,
				room_id: ROOMS.DRUMLOKAAL,
			}),
		);
	});

	it('teacher cannot see other teachers availability', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const data = unwrap(await db.from('teacher_availability').select('*').eq('teacher_user_id', bobTeacherUserId));

		expect(data).toHaveLength(0);
	});

	it('student sees only linked teacher availability', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const eveTeacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_EVE);

		const data = unwrap(await db.from('teacher_availability').select('*'));

		expect(data).toHaveLength(TEACHER_AVAILABILITY.TEACHER_EVE);
		expect(data.every((row) => row.teacher_user_id === eveTeacherUserId)).toBe(true);
	});

	it('user without role cannot see any availability', async () => {
		const db = await createClientAs(TestUsers.USER_001);

		const data = unwrap(await db.from('teacher_availability').select('*'));

		expect(data).toHaveLength(0);
	});
});
