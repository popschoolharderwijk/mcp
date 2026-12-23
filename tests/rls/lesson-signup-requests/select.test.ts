import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAnon, createClientAs, createClientBypassRLS } from '../../db';
import type { LessonSignupRequestInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { type TestUser, TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();
const lessonTypeId = fixtures.requireLessonTypeId('Gitaar');
const lessonFormId = fixtures.requireDefaultLessonFormId('Gitaar');

// Three signup requests we seed and clean up around the test:
//   matchingStudent  → email matches student-009 profile
//   matchingTeacher  → email matches teacher-alice profile
//   external         → unrelated email (no profile)
const seededIds: string[] = [];

async function seedRequest(email: string): Promise<string> {
	const payload: LessonSignupRequestInsert = {
		first_name: 'Test',
		last_name: 'Signup',
		email,
		date_of_birth: '2010-05-01',
		lesson_type_id: lessonTypeId,
		lesson_form_id: lessonFormId,
		status: 'pending',
	};
	const [row] = unwrap(await dbNoRLS.from('lesson_signup_requests').insert(payload).select('id'));
	seededIds.push(row.id);
	return row.id;
}

let matchingStudentId: string;
let matchingTeacherId: string;
let externalId: string;

beforeAll(async () => {
	matchingStudentId = await seedRequest(TestUsers.STUDENT_009);
	matchingTeacherId = await seedRequest(TestUsers.TEACHER_ALICE);
	externalId = await seedRequest('outsider-001@popschoolharderwijk.nl');
	initialState = await setupState();
});

afterAll(async () => {
	if (seededIds.length > 0) {
		unwrap(await dbNoRLS.from('lesson_signup_requests').delete().in('id', seededIds));
	}
	await verifyState(initialState);
});

/**
 * lesson_signup_requests SELECT policy:
 *   is_privileged()
 *   OR email matches caller profile
 *   OR linked trial_lessons.student_user_id = caller
 *   OR linked trial_lessons.teacher_user_id = caller's teacher id
 *
 * → site_admin / admin / staff: see all
 * → teachers / students / plain users: own email and/or linked trial rows
 * → anon: privilege-denied on SELECT
 */
describe('RLS: lesson_signup_requests SELECT - privileged roles see everything', () => {
	async function expectSeesAll(user: TestUser) {
		const db = await createClientAs(user);
		const data = unwrap(await db.from('lesson_signup_requests').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).toContain(matchingStudentId);
		expect(ids).toContain(matchingTeacherId);
		expect(ids).toContain(externalId);
	}

	it('site_admin sees all requests', () => expectSeesAll(TestUsers.SITE_ADMIN));
	it('admin sees all requests', () => expectSeesAll(TestUsers.ADMIN_ONE));
	it('staff sees all requests', () => expectSeesAll(TestUsers.STAFF_ONE));
});

describe('RLS: lesson_signup_requests SELECT - email-matched access', () => {
	it('student only sees signup requests matching their own email', async () => {
		const db = await createClientAs(TestUsers.STUDENT_009);
		const data = unwrap(await db.from('lesson_signup_requests').select('id, email'));
		const ids = data.map((r) => r.id);
		expect(ids).toContain(matchingStudentId);
		expect(ids).not.toContain(matchingTeacherId);
		expect(ids).not.toContain(externalId);
		for (const row of data) {
			expect(row.email.toLowerCase()).toBe(TestUsers.STUDENT_009);
		}
	});

	it('other student does not see another student email request', async () => {
		const db = await createClientAs(TestUsers.STUDENT_010);
		const data = unwrap(await db.from('lesson_signup_requests').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).not.toContain(matchingStudentId);
		expect(ids).not.toContain(matchingTeacherId);
		expect(ids).not.toContain(externalId);
	});

	it('teacher sees own-email signup and not unrelated seeded requests', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const data = unwrap(await db.from('lesson_signup_requests').select('id, email'));
		const ids = data.map((r) => r.id);
		expect(ids).toContain(matchingTeacherId);
		expect(ids).not.toContain(matchingStudentId);
		expect(ids).not.toContain(externalId);
	});

	it('other teacher does not see Alice email-matched or unrelated seeded requests', async () => {
		const db = await createClientAs(TestUsers.TEACHER_BOB);
		const data = unwrap(await db.from('lesson_signup_requests').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).not.toContain(matchingStudentId);
		expect(ids).not.toContain(matchingTeacherId);
		expect(ids).not.toContain(externalId);
	});

	it('plain user without matching email sees nothing', async () => {
		const db = await createClientAs(TestUsers.USER_001);
		const data = unwrap(await db.from('lesson_signup_requests').select('id'));
		expect(data).toHaveLength(0);
	});

	it('student can read a signup linked via trial_lessons even when emails differ', async () => {
		const signupId = await seedRequest('different-email-for-trial-link@example.com');
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_010);
		const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);
		const [trial] = unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.insert({
					signup_request_id: signupId,
					student_user_id: studentUserId,
					teacher_user_id: teacherUserId,
					lesson_type_id: lessonTypeId,
					lesson_form_id: lessonFormId,
					scheduled_date: '2030-06-01',
					scheduled_start_time: '10:00:00',
					duration_minutes: 30,
				})
				.select('id'),
		);

		const db = await createClientAs(TestUsers.STUDENT_010);
		const data = unwrap(await db.from('lesson_signup_requests').select('id'));
		expect(data.map((row) => row.id)).toContain(signupId);

		unwrap(await dbNoRLS.from('trial_lessons').delete().eq('id', trial.id).select('id'));
	});

	it('assigned teacher can read a signup linked via trial_lessons; other teacher cannot', async () => {
		const signupId = await seedRequest('teacher-trial-link@example.com');
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_010);
		const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);
		const [trial] = unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.insert({
					signup_request_id: signupId,
					student_user_id: studentUserId,
					teacher_user_id: teacherUserId,
					lesson_type_id: lessonTypeId,
					lesson_form_id: lessonFormId,
					scheduled_date: '2030-06-02',
					scheduled_start_time: '11:00:00',
					duration_minutes: 30,
				})
				.select('id'),
		);

		const alice = await createClientAs(TestUsers.TEACHER_ALICE);
		const aliceIds = unwrap(await alice.from('lesson_signup_requests').select('id')).map((row) => row.id);
		expect(aliceIds).toContain(signupId);

		const bob = await createClientAs(TestUsers.TEACHER_BOB);
		const bobIds = unwrap(await bob.from('lesson_signup_requests').select('id')).map((row) => row.id);
		expect(bobIds).not.toContain(signupId);

		unwrap(await dbNoRLS.from('trial_lessons').delete().eq('id', trial.id).select('id'));
	});

	it('cancelled trial does not grant the former teacher SELECT on the signup request', async () => {
		const signupId = await seedRequest('cancelled-teacher-trial-link@example.com');
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_010);
		const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);
		const [trial] = unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.insert({
					signup_request_id: signupId,
					student_user_id: studentUserId,
					teacher_user_id: teacherUserId,
					lesson_type_id: lessonTypeId,
					lesson_form_id: lessonFormId,
					scheduled_date: '2030-06-03',
					scheduled_start_time: '12:00:00',
					duration_minutes: 30,
					cancelled_at: '2030-06-03T12:00:00.000Z',
				})
				.select('id'),
		);

		const alice = await createClientAs(TestUsers.TEACHER_ALICE);
		const aliceIds = unwrap(await alice.from('lesson_signup_requests').select('id')).map((row) => row.id);
		expect(aliceIds).not.toContain(signupId);

		unwrap(await dbNoRLS.from('trial_lessons').delete().eq('id', trial.id).select('id'));
	});
});

describe('RLS: lesson_signup_requests anon access', () => {
	it('anon select on lesson_signup_requests is privilege-denied', async () => {
		const db = createClientAnon();
		expectInsufficientPrivilege(unwrapError(await db.from('lesson_signup_requests').select('*').limit(1)));
	});

	it('anon cannot INSERT a pending request (edge service_role only)', async () => {
		const db = createClientAnon();
		const payload: LessonSignupRequestInsert = {
			first_name: 'Anon',
			last_name: 'Public',
			email: `anon-${Date.now()}@popschoolharderwijk.nl`,
			date_of_birth: '2010-05-01',
			lesson_type_id: lessonTypeId,
			lesson_form_id: lessonFormId,
			status: 'pending',
		};
		expectInsufficientPrivilege(unwrapError(await db.from('lesson_signup_requests').insert(payload)));
	});
});
