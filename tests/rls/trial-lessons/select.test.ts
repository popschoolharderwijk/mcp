/**
 * RLS tests for trial_lessons SELECT policy.
 *
 * Rule: student_user_id = auth.uid() OR teacher_user_id = teacher of current user OR is_privileged()
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { LessonSignupRequestInsert, TrialLessonInsert } from '../../types';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { type TestUser, TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();
const lessonTypeId = fixtures.requireLessonTypeId('Gitaar');
const lessonFormId = fixtures.requireDefaultLessonFormId('Gitaar');

const studentAUserId = fixtures.requireUserId(TestUsers.STUDENT_009);
const studentBUserId = fixtures.requireUserId(TestUsers.STUDENT_010);
const teacherAliceUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const teacherBobUserId = fixtures.requireUserId(TestUsers.TEACHER_BOB);

const seededTrialIds: string[] = [];
const seededSignupIds: string[] = [];

async function seedSignupRequest(suffix: string): Promise<string> {
	const payload: LessonSignupRequestInsert = {
		first_name: 'Trial',
		last_name: 'Select',
		email: `trial-select-${suffix}@popschoolharderwijk.nl`,
		date_of_birth: '2010-05-01',
		lesson_type_id: lessonTypeId,
		lesson_form_id: lessonFormId,
		status: 'trial_scheduled',
	};
	const [row] = unwrap(await dbNoRLS.from('lesson_signup_requests').insert(payload).select('id'));
	seededSignupIds.push(row.id);
	return row.id;
}

async function seedTrial(studentUserId: string, teacherUserId: string, suffix: string): Promise<string> {
	const signupRequestId = await seedSignupRequest(suffix);
	const payload: TrialLessonInsert = {
		signup_request_id: signupRequestId,
		student_user_id: studentUserId,
		teacher_user_id: teacherUserId,
		lesson_type_id: lessonTypeId,
		lesson_form_id: lessonFormId,
		scheduled_date: '2030-01-15',
		scheduled_start_time: '15:00:00',
		duration_minutes: 30,
	};
	const [row] = unwrap(await dbNoRLS.from('trial_lessons').insert(payload).select('id'));
	seededTrialIds.push(row.id);
	return row.id;
}

let trialA: string;
let trialB: string;

beforeAll(async () => {
	initialState = await setupState();
	trialA = await seedTrial(studentAUserId, teacherAliceUserId, 'a');
	trialB = await seedTrial(studentBUserId, teacherBobUserId, 'b');
});

afterAll(async () => {
	unwrap(await dbNoRLS.from('trial_lessons').delete().in('id', seededTrialIds).select('id'));
	unwrap(await dbNoRLS.from('lesson_signup_requests').delete().in('id', seededSignupIds).select('id'));
	await verifyState(initialState);
});

describe('RLS: trial_lessons SELECT - privileged sees all', () => {
	async function expectSeesAll(user: TestUser) {
		const db = await createClientAs(user);
		const data = unwrap(await db.from('trial_lessons').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).toContain(trialA);
		expect(ids).toContain(trialB);
	}
	it('site_admin', () => expectSeesAll(TestUsers.SITE_ADMIN));
	it('admin', () => expectSeesAll(TestUsers.ADMIN_ONE));
	it('staff', () => expectSeesAll(TestUsers.STAFF_ONE));
});

describe('RLS: trial_lessons SELECT - student/teacher scoping', () => {
	it('student sees only their own trial', async () => {
		const db = await createClientAs(TestUsers.STUDENT_009);
		const data = unwrap(await db.from('trial_lessons').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).toContain(trialA);
		expect(ids).not.toContain(trialB);
	});

	it('teacher sees only trials assigned to them', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const data = unwrap(await db.from('trial_lessons').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).toContain(trialA);
		expect(ids).not.toContain(trialB);
	});

	it('unrelated student sees no trials', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('trial_lessons').select('id'));
		const ids = data.map((r) => r.id);
		expect(ids).not.toContain(trialA);
		expect(ids).not.toContain(trialB);
	});
});
