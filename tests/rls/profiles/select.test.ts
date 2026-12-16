import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { LESSON_AGREEMENTS, MID_MONTH_PRORATA_STUDENTS, TEACHER_LINKED_STUDENTS } from '../seed-data-constants';
import { createTempTrialKit } from '../temp-trial';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();
const { insertTempTrial, cancelTempTrial, cleanupTempTrials } = createTempTrialKit();

const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const aliceId = () => fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaarles');

async function insertAliceStudent001Trial(options: { cancelled_at?: string } = {}): Promise<string> {
	return insertTempTrial({
		studentUserId: student001Id(),
		teacherUserId: aliceId(),
		lessonTypeId: gitaarId(),
		emailPrefix: 'temp-profile',
		scheduled_date: '2031-02-10',
		cancelled_at: options.cancelled_at ?? null,
	});
}

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await cleanupTempTrials();
	await verifyState(initialState);
});

const { allProfiles } = fixtures;

describe('RLS: profiles SELECT', () => {
	it('site_admin sees all profiles', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const data = unwrap(await db.from('profiles').select('*'));

		expect(data).toHaveLength(allProfiles.length);
	});

	it('admin sees all profiles', async () => {
		const db = await createClientAs(TestUsers.ADMIN_ONE);

		const data = unwrap(await db.from('profiles').select('*'));

		expect(data).toHaveLength(allProfiles.length);
	});

	it('staff sees all profiles', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const data = unwrap(await db.from('profiles').select('*'));

		expect(data).toHaveLength(allProfiles.length);
	});

	it('teacher sees own profile and profiles of their students', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const data = unwrap(await db.from('profiles').select('*'));

		// Own profile + agreement students 009–020 + pro-rata 063/064 + trial-only 061
		const teacherAliceSequentialEmails = Array.from(
			{ length: 12 },
			(_, i) => `student-${String(i + 9).padStart(3, '0')}@test.nl`,
		);
		const allowedEmails = new Set([
			TestUsers.TEACHER_ALICE,
			...teacherAliceSequentialEmails,
			MID_MONTH_PRORATA_STUDENTS.PAST.EMAIL,
			MID_MONTH_PRORATA_STUDENTS.FUTURE.EMAIL,
			TestUsers.STUDENT_061,
		]);
		expect(LESSON_AGREEMENTS.TEACHER_ALICE).toBe(14);
		expect(teacherAliceSequentialEmails).toHaveLength(12);

		expect(data).toHaveLength(TEACHER_LINKED_STUDENTS.TEACHER_ALICE + 1);
		expect(data).toHaveLength(allowedEmails.size);

		for (const profile of data) {
			expect(allowedEmails.has(profile.email)).toBe(true);
		}
		const emails = data.map((p) => p.email);
		expect(emails).toHaveLength(new Set(emails).size);
	});

	it('user without role sees only own profile', async () => {
		const db = await createClientAs(TestUsers.USER_001);

		// Query profiles - RLS should filter to only their row (no role = no teacher/student profile access)
		const data = unwrap(await db.from('profiles').select('*'));

		expect(data).toHaveLength(1);

		const [user] = data;
		expect(user).toBeDefined();
		expect(user.email).toBe(TestUsers.USER_001);
	});

	it('user sees only own profile (no other users)', async () => {
		const db = await createClientAs(TestUsers.USER_001);

		const data = unwrap(await db.from('profiles').select('*'));

		expect(data).toHaveLength(1);

		const [profile] = data;
		expect(profile).toBeDefined();
		expect(profile.email).toBe(TestUsers.USER_001);
	});

	it('student sees only own profile (not assigned teachers)', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);

		const data = unwrap(await db.from('profiles').select('email'));

		expect(data).toHaveLength(1);
		expect(data[0]?.email).toBe(TestUsers.STUDENT_001);
	});

	it('teacher with only an active trial sees the full student profile', async () => {
		const trialId = await insertAliceStudent001Trial();
		const expected = fixtures.requireProfile(TestUsers.STUDENT_001);
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const profile = unwrapSingleRow(
			await db
				.from('profiles')
				.select('user_id, email, phone_number, street_name, postal_code, city, date_of_birth')
				.eq('user_id', student001Id())
				.single(),
		);
		expect(profile.email).toBe(expected.email);
		expect(profile.phone_number).toBe(expected.phone_number);
		expect(profile.street_name).toBe(expected.street_name);
		expect(profile.postal_code).toBe(expected.postal_code);
		expect(profile.city).toBe(expected.city);
		expect(profile.date_of_birth).toBe(expected.date_of_birth);

		await cancelTempTrial(trialId, '2031-02-11T10:00:00.000Z');
		const afterCancel = unwrap(await db.from('profiles').select('user_id').eq('user_id', student001Id()));
		expect(afterCancel).toHaveLength(0);
		await cleanupTempTrials();
	});
});
