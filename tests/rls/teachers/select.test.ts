import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { createTempTrialKit } from '../temp-trial';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();
const { insertTempTrial, cancelTempTrial, cleanupTempTrials } = createTempTrialKit();

const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const aliceId = () => fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaarles');

async function insertAliceStudent001Trial(): Promise<string> {
	return insertTempTrial({
		studentUserId: student001Id(),
		teacherUserId: aliceId(),
		lessonTypeId: gitaarId(),
		emailPrefix: 'temp-teacher-select',
		scheduled_date: '2031-02-16',
		scheduled_start_time: '13:00:00',
	});
}

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await cleanupTempTrials();
	await verifyState(initialState);
});

/**
 * Teachers SELECT permissions:
 *
 * TEACHERS:
 * - Can view their own teacher record only
 *
 * STUDENTS:
 * - Can view teachers they have a lesson_agreement or active trial with
 *
 * STAFF/ADMIN/SITE_ADMIN:
 * - Can view all teacher records
 *
 * USER WITHOUT ROLE:
 * - Cannot view any teacher records
 */
describe('RLS: teachers SELECT', () => {
	it('site_admin sees all teachers', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const data = unwrap(await db.from('teachers').select('*'));

		expect(data).toHaveLength(fixtures.allTeachers.length);
	});

	it('admin sees all teachers', async () => {
		const db = await createClientAs(TestUsers.ADMIN_ONE);

		const data = unwrap(await db.from('teachers').select('*'));

		expect(data).toHaveLength(fixtures.allTeachers.length);
	});

	it('staff sees all teachers', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const data = unwrap(await db.from('teachers').select('*'));

		expect(data).toHaveLength(fixtures.allTeachers.length);
	});

	it('teacher can see only their own record', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const aliceUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

		const data = unwrap(await db.from('teachers').select('*'));

		expect(data).toHaveLength(1);
		expect(data[0]?.user_id).toBe(aliceUserId);
	});

	it('teacher cannot see other teachers', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const bobTeacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_BOB);

		const data = unwrap(await db.from('teachers').select('*').eq('user_id', bobTeacherUserId));

		expect(data).toHaveLength(0);
	});

	it('student sees only teachers they have a lesson_agreement with', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		// STUDENT_001 has 1 agreement (Bandcoaching with Teacher Eve) → 1 teacher
		const expectedTeacherCount = 1;

		const data = unwrap(await db.from('teachers').select('*'));

		expect(data).toHaveLength(expectedTeacherCount);
		// Should be Teacher Eve (student 001's only teacher in seed)
		const teacherUserIds = data.map((t) => t.user_id);
		const eveUserId = fixtures.requireUserId(TestUsers.TEACHER_EVE);
		expect(teacherUserIds).toContain(eveUserId);
	});

	it('student with an active trial sees that teacher on teachers and loses access after cancel', async () => {
		const trialId = await insertAliceStudent001Trial();
		const db = await createClientAs(TestUsers.STUDENT_001);

		const withTrial = unwrap(await db.from('teachers').select('user_id'));
		expect(withTrial.some((row) => row.user_id === aliceId())).toBe(true);

		await cancelTempTrial(trialId, '2031-02-17T10:00:00.000Z');
		const afterCancel = unwrap(await db.from('teachers').select('user_id'));
		expect(afterCancel.some((row) => row.user_id === aliceId())).toBe(false);
		await cleanupTempTrials();
	});

	it('user without role cannot see any teachers', async () => {
		const db = await createClientAs(TestUsers.USER_001);

		const data = unwrap(await db.from('teachers').select('*'));

		expect(data).toHaveLength(0);
	});
});
