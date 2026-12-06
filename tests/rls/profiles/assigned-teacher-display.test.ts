/**
 * Students / trial students may only see name+avatar of assigned teachers
 * via assigned_teacher_display — not full profiles rows.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { LessonSignupRequestInsert, TrialLessonInsert } from '../../types';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TEACHER_VIEWED_BY_STUDENT } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();
const dbNoRLS = createClientBypassRLS();

const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const aliceId = () => fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const eveId = () => fixtures.requireUserId(TestUsers.TEACHER_EVE);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaarles');

const tempTrialIds: string[] = [];
const tempSignupIds: string[] = [];
let tempSignupCounter = 0;
const CLEANUP_SENTINEL_ID = '00000000-0000-0000-0000-000000000000';

async function insertTempTrial(options: {
	cancelled_at?: string;
	signup_status?: 'trial_scheduled' | 'agreement_requested' | 'agreement_declined';
}): Promise<string> {
	tempSignupCounter += 1;
	const signupPayload: LessonSignupRequestInsert = {
		first_name: 'Temp',
		last_name: 'Trial',
		email: `temp-trial-${tempSignupCounter}@student-001.test.nl`,
		lesson_type_id: gitaarId(),
		status: options.signup_status ?? 'trial_scheduled',
	};
	const [signup] = unwrap(await dbNoRLS.from('lesson_signup_requests').insert(signupPayload).select('id'));
	tempSignupIds.push(signup.id);

	const trialPayload: TrialLessonInsert = {
		signup_request_id: signup.id,
		student_user_id: student001Id(),
		teacher_user_id: aliceId(),
		lesson_type_id: gitaarId(),
		scheduled_date: '2031-01-10',
		scheduled_start_time: '10:00:00',
		duration_minutes: 30,
		cancelled_at: options.cancelled_at ?? null,
	};
	const [created] = unwrap(await dbNoRLS.from('trial_lessons').insert(trialPayload).select('id'));
	tempTrialIds.push(created.id);
	return created.id;
}

async function cleanupTempTrials() {
	unwrap(
		await dbNoRLS
			.from('trial_lessons')
			.delete()
			.in('id', [CLEANUP_SENTINEL_ID, ...tempTrialIds])
			.select('id'),
	);
	tempTrialIds.length = 0;
	unwrap(
		await dbNoRLS
			.from('lesson_signup_requests')
			.delete()
			.in('id', [CLEANUP_SENTINEL_ID, ...tempSignupIds])
			.select('id'),
	);
	tempSignupIds.length = 0;
}

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await cleanupTempTrials();
	await verifyState(initialState);
});

describe('assigned_teacher_display', () => {
	it('student sees only assigned agreement teachers with display fields', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('assigned_teacher_display').select('*'));

		expect(data).toHaveLength(TEACHER_VIEWED_BY_STUDENT.STUDENT_001);
		expect(data[0]?.user_id).toBe(eveId());
		expect(Object.keys(data[0] ?? {}).sort()).toEqual(['avatar_url', 'first_name', 'last_name', 'user_id']);
	});

	it('student cannot read full profile of their assigned teacher', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('profiles').select('user_id, email').eq('user_id', eveId()));
		expect(data).toHaveLength(0);
	});

	it('student with an active trial (no agreement) sees that trial teacher on the display view', async () => {
		await insertTempTrial({});
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('assigned_teacher_display').select('user_id'));
		expect(data.some((row) => row.user_id === aliceId())).toBe(true);
		await cleanupTempTrials();
	});

	it('cancelled trial alone does not expose the teacher on the display view', async () => {
		await insertTempTrial({ cancelled_at: '2031-01-11T10:00:00.000Z' });
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('assigned_teacher_display').select('user_id'));
		expect(data.some((row) => row.user_id === aliceId())).toBe(false);
		await cleanupTempTrials();
	});

	it('student still sees the trial teacher when signup is agreement_requested or agreement_declined', async () => {
		await insertTempTrial({ signup_status: 'agreement_requested' });
		const dbRequested = await createClientAs(TestUsers.STUDENT_001);
		const requested = unwrap(await dbRequested.from('assigned_teacher_display').select('user_id'));
		expect(requested.some((row) => row.user_id === aliceId())).toBe(true);
		await cleanupTempTrials();

		await insertTempTrial({ signup_status: 'agreement_declined' });
		const dbDeclined = await createClientAs(TestUsers.STUDENT_001);
		const declined = unwrap(await dbDeclined.from('assigned_teacher_display').select('user_id'));
		expect(declined.some((row) => row.user_id === aliceId())).toBe(true);
		await cleanupTempTrials();
	});

	it('student does not see an unrelated teacher on the display view', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('assigned_teacher_display').select('user_id'));
		expect(data.some((row) => row.user_id === aliceId())).toBe(false);
	});
});

describe('profiles SELECT for students after display-only teacher access', () => {
	it('student sees only own profile on profiles', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('profiles').select('email'));
		expect(data).toHaveLength(1);
		expect(data[0]?.email).toBe(TestUsers.STUDENT_001);
	});

	it('seed trial student 001 still has an active trial with Eve', async () => {
		const row = unwrapSingleRow(
			await dbNoRLS
				.from('trial_lessons')
				.select('teacher_user_id, cancelled_at')
				.eq('id', '75000000-0001-0000-0000-000000000000')
				.single(),
		);
		expect(row.cancelled_at).toBeNull();
		expect(row.teacher_user_id).toBe(eveId());
	});
});
