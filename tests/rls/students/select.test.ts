import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { STUDENTS, TEACHER_LINKED_STUDENTS } from '../seed-data-constants';
import { createTempTrialKit } from '../temp-trial';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();
const { insertTempTrial, cancelTempTrial, cleanupTempTrials } = createTempTrialKit();

const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const aliceId = () => fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaar');

async function insertAliceStudent001Trial(): Promise<string> {
	return insertTempTrial({
		studentUserId: student001Id(),
		teacherUserId: aliceId(),
		lessonTypeId: gitaarId(),
		emailPrefix: 'temp-student-select',
		scheduled_date: '2031-02-12',
		scheduled_start_time: '11:00:00',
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
 * Students SELECT permissions:
 *
 * STUDENTS:
 * - Can view their own student record only
 *
 * TEACHERS:
 * - Can view student records for students they have a lesson_agreement or active trial with
 *
 * STAFF/ADMIN/SITE_ADMIN:
 * - Can view all student records
 *
 * USERS WITHOUT ROLE:
 * - Cannot view any student records
 */
describe('RLS: students SELECT', () => {
	it('site_admin sees all students', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const data = unwrap(await db.from('students').select('*'));

		expect(data).toHaveLength(STUDENTS.TOTAL);
	});

	it('admin sees all students', async () => {
		const db = await createClientAs(TestUsers.ADMIN_ONE);

		const data = unwrap(await db.from('students').select('*'));

		expect(data).toHaveLength(STUDENTS.TOTAL);
	});

	it('staff sees all students', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const data = unwrap(await db.from('students').select('*'));

		expect(data).toHaveLength(STUDENTS.TOTAL);
	});

	it('student can see only their own record', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const studentAUserId = fixtures.requireUserId(TestUsers.STUDENT_001);

		const data = unwrap(await db.from('students').select('*'));

		expect(data).toHaveLength(1);
		expect(data[0].user_id).toBe(studentAUserId);
	});

	it('student cannot see other students', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const studentBUserId = fixtures.requireStudentId(TestUsers.STUDENT_002);

		const data = unwrap(await db.from('students').select('*').eq('user_id', studentBUserId));

		expect(data).toHaveLength(0);
	});

	it('teacher sees students linked via lesson_agreement or active trial', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const aliceTeacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
		const allowedStudentUserIds = new Set(
			fixtures.allLessonAgreements
				.filter((a) => fixtures.requireClassForAgreement(a).teacher_user_id === aliceTeacherUserId)
				.map((a) => a.student_user_id),
		);
		allowedStudentUserIds.add(fixtures.requireUserId(TestUsers.STUDENT_061));

		const data = unwrap(await db.from('students').select('*'));

		expect(data).toHaveLength(TEACHER_LINKED_STUDENTS.TEACHER_ALICE);
		expect(data).toHaveLength(allowedStudentUserIds.size);

		for (const row of data) {
			expect(allowedStudentUserIds.has(row.user_id)).toBe(true);
		}
	});

	it('user without role cannot see any students', async () => {
		// Use USER_010 (no role) - never used by other tests that create students
		const db = await createClientAs(TestUsers.USER_010);

		const data = unwrap(await db.from('students').select('*'));

		expect(data).toHaveLength(0);
	});

	it('teacher with only an active trial sees the student row including parent contact', async () => {
		const trialId = await insertAliceStudent001Trial();
		const expected = fixtures.requireStudent(TestUsers.STUDENT_001);
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const row = unwrapSingleRow(
			await db
				.from('students')
				.select('user_id, parent_name, parent_email, parent_phone_number')
				.eq('user_id', student001Id())
				.single(),
		);
		expect(row.parent_name).toBe(expected.parent_name);
		expect(row.parent_email).toBe(expected.parent_email);
		expect(row.parent_phone_number).toBe(expected.parent_phone_number);

		await cancelTempTrial(trialId, '2031-02-13T10:00:00.000Z');
		const afterCancel = unwrap(await db.from('students').select('user_id').eq('user_id', student001Id()));
		expect(afterCancel).toHaveLength(0);
		await cleanupTempTrials();
	});
});
