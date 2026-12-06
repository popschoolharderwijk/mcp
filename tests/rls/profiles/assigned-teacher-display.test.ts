/**
 * Students / trial students may see name/avatar/email/phone of assigned teachers
 * via assigned_teacher_display — not full profiles rows (no address/DOB).
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TEACHER_VIEWED_BY_STUDENT } from '../seed-data-constants';
import { createTempTrialKit } from '../temp-trial';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();
const { dbNoRLS, insertTempTrial, cleanupTempTrials } = createTempTrialKit();

const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const aliceId = () => fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const eveId = () => fixtures.requireUserId(TestUsers.TEACHER_EVE);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaarles');

async function insertAliceStudent001Trial(
	options: {
		cancelled_at?: string;
		signup_status?: 'trial_scheduled' | 'agreement_requested' | 'agreement_declined';
	} = {},
): Promise<string> {
	return insertTempTrial({
		studentUserId: student001Id(),
		teacherUserId: aliceId(),
		lessonTypeId: gitaarId(),
		emailPrefix: 'temp-trial',
		cancelled_at: options.cancelled_at ?? null,
		signup_status: options.signup_status,
	});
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
		expect(Object.keys(data[0] ?? {}).sort()).toEqual([
			'avatar_url',
			'email',
			'first_name',
			'last_name',
			'phone_number',
			'user_id',
		]);
		expect(data[0]?.email).toBe(TestUsers.TEACHER_EVE);
		expect(data[0]?.phone_number).toBe(fixtures.requireProfile(TestUsers.TEACHER_EVE).phone_number);
	});

	it('student cannot read full profile of their assigned teacher', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('profiles').select('user_id, email').eq('user_id', eveId()));
		expect(data).toHaveLength(0);
	});

	it('student with an active trial (no agreement) sees that trial teacher with email and phone', async () => {
		await insertAliceStudent001Trial({});
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('assigned_teacher_display').select('*'));
		const alice = data.find((row) => row.user_id === aliceId());
		expect(alice).toBeDefined();
		expect(alice?.email).toBe(TestUsers.TEACHER_ALICE);
		expect(alice?.phone_number).toBe(fixtures.requireProfile(TestUsers.TEACHER_ALICE).phone_number);
		const profiles = unwrap(await db.from('profiles').select('user_id').eq('user_id', aliceId()));
		expect(profiles).toHaveLength(0);
		await cleanupTempTrials();
	});

	it('cancelled trial alone does not expose the teacher on the display view', async () => {
		await insertAliceStudent001Trial({ cancelled_at: '2031-01-11T10:00:00.000Z' });
		const db = await createClientAs(TestUsers.STUDENT_001);
		const data = unwrap(await db.from('assigned_teacher_display').select('user_id'));
		expect(data.some((row) => row.user_id === aliceId())).toBe(false);
		await cleanupTempTrials();
	});

	it('student still sees the trial teacher when signup is agreement_requested or agreement_declined', async () => {
		await insertAliceStudent001Trial({ signup_status: 'agreement_requested' });
		const dbRequested = await createClientAs(TestUsers.STUDENT_001);
		const requested = unwrap(await dbRequested.from('assigned_teacher_display').select('user_id'));
		expect(requested.some((row) => row.user_id === aliceId())).toBe(true);
		await cleanupTempTrials();

		await insertAliceStudent001Trial({ signup_status: 'agreement_declined' });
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
