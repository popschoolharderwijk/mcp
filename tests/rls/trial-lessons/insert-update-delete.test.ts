/**
 * RLS tests for trial_lessons INSERT/UPDATE/DELETE policies.
 * INSERT/DELETE: privileged only.
 * UPDATE: privileged any column (cancel via cancelled_at); teacher schedule or given_at while active.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PostgresErrorCodes } from '../../../src/integrations/supabase/errorcodes';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { LessonSignupRequestInsert, TrialLessonInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();
const lessonTypeId = fixtures.requireLessonTypeId('Gitaar');
const lessonFormId = fixtures.requireDefaultLessonFormId('Gitaar');

const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_009);
const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

const seededTrialIds: string[] = [];
const seededSignupIds: string[] = [];
let signupCounter = 0;

async function seedSignupRequest(status: 'pending' | 'trial_scheduled' = 'trial_scheduled'): Promise<string> {
	signupCounter += 1;
	const payload: LessonSignupRequestInsert = {
		first_name: 'Trial',
		last_name: 'RLS',
		email: `trial-rls-${signupCounter}@popschoolharderwijk.nl`,
		date_of_birth: '2010-05-01',
		lesson_type_id: lessonTypeId,
		lesson_form_id: lessonFormId,
		status,
	};
	const [row] = unwrap(await dbNoRLS.from('lesson_signup_requests').insert(payload).select('id'));
	seededSignupIds.push(row.id);
	return row.id;
}

function makeInsert(signupRequestId: string): TrialLessonInsert {
	return {
		signup_request_id: signupRequestId,
		student_user_id: studentUserId,
		teacher_user_id: teacherUserId,
		lesson_type_id: lessonTypeId,
		lesson_form_id: lessonFormId,
		scheduled_date: '2030-02-15',
		scheduled_start_time: '15:00:00',
		duration_minutes: 30,
	};
}

async function seedTrial(signupStatus: 'pending' | 'trial_scheduled' = 'trial_scheduled'): Promise<string> {
	const signupRequestId = await seedSignupRequest(signupStatus);
	const [created] = unwrap(await dbNoRLS.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id'));
	seededTrialIds.push(created.id);
	return created.id;
}

beforeAll(async () => {
	initialState = await setupState();
	await seedTrial();
});

afterAll(async () => {
	unwrap(await dbNoRLS.from('trial_lessons').delete().in('id', seededTrialIds).select('id'));
	unwrap(await dbNoRLS.from('lesson_signup_requests').delete().in('id', seededSignupIds).select('id'));
	await verifyState(initialState);
});

describe('trial_lessons INSERT RLS', () => {
	it('staff can insert', async () => {
		const signupRequestId = await seedSignupRequest();
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const [row] = unwrap(await db.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id'));
		seededTrialIds.push(row.id);
		expect(row.id).toBeTruthy();
	});

	it('teacher cannot insert', async () => {
		const signupRequestId = await seedSignupRequest();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		expectInsufficientPrivilege(
			unwrapError(await db.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id')),
		);
	});

	it('student cannot insert', async () => {
		const signupRequestId = await seedSignupRequest();
		const db = await createClientAs(TestUsers.STUDENT_009);
		expectInsufficientPrivilege(
			unwrapError(await db.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id')),
		);
	});
});

describe('trial_lessons UPDATE RLS', () => {
	it('teacher can update schedule fields on their assigned trial', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrap(
			await db
				.from('trial_lessons')
				.update({
					scheduled_date: '2030-03-01',
					scheduled_start_time: '16:30:00',
					duration_minutes: 45,
				})
				.eq('id', id)
				.select('id'),
		);
		const row = unwrapSingleRow(
			await dbNoRLS
				.from('trial_lessons')
				.select('scheduled_date, scheduled_start_time, duration_minutes')
				.eq('id', id)
				.single(),
		);
		expect(row.scheduled_date).toBe('2030-03-01');
		expect(row.scheduled_start_time).toBe('16:30:00');
		expect(row.duration_minutes).toBe(45);
	});

	it('teacher cannot update non-schedule fields on their assigned trial', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrapError(await db.from('trial_lessons').update({ notes: 'x' }).eq('id', id).select('id'));
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('notes').eq('id', id).single()).notes,
		).toBeNull();
	});

	it('teacher can set given_at on an active trial and syncs signup to trial_given', async () => {
		const id = await seedTrial();
		const signupId = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('signup_request_id').eq('id', id).single(),
		).signup_request_id;
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrap(
			await db.from('trial_lessons').update({ given_at: '2030-02-16T12:00:00.000Z' }).eq('id', id).select('id'),
		);
		const trial = unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('given_at').eq('id', id).single());
		expect(trial.given_at).toBe('2030-02-16T12:00:00+00:00');
		const signup = unwrapSingleRow(
			await dbNoRLS.from('lesson_signup_requests').select('status').eq('id', signupId).single(),
		);
		expect(signup.status).toBe('trial_given');
	});

	it('teacher cannot set cancelled_at', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrapError(
			await db
				.from('trial_lessons')
				.update({ cancelled_at: '2030-02-16T12:00:00.000Z' })
				.eq('id', id)
				.select('id'),
		);
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('cancelled_at').eq('id', id).single())
				.cancelled_at,
		).toBeNull();
	});

	it('teacher cannot update after given_at is set', async () => {
		const id = await seedTrial();
		unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.update({ given_at: '2030-02-16T12:00:00.000Z' })
				.eq('id', id)
				.select('id'),
		);
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrapError(await db.from('trial_lessons').update({ scheduled_date: '2030-04-01' }).eq('id', id).select('id'));
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('scheduled_date').eq('id', id).single())
				.scheduled_date,
		).toBe('2030-02-15');
	});

	it('other teacher cannot set given_at', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_BOB);
		expect(
			unwrap(
				await db
					.from('trial_lessons')
					.update({ given_at: '2030-02-16T12:00:00.000Z' })
					.eq('id', id)
					.select('id'),
			),
		).toHaveLength(0);
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('given_at').eq('id', id).single()).given_at,
		).toBeNull();
	});

	it('student cannot update their own trial', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.STUDENT_009);
		expect(unwrap(await db.from('trial_lessons').update({ notes: 'x' }).eq('id', id).select('id'))).toHaveLength(0);
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('notes').eq('id', id).single()).notes,
		).toBeNull();
	});

	it('admin can update notes', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		unwrap(await db.from('trial_lessons').update({ notes: 'updated' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('notes').eq('id', id).single()).notes).toBe(
			'updated',
		);
	});

	it('teacher cannot set given_at after the signup left trial_scheduled', async () => {
		const id = await seedTrial();
		const signupId = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('signup_request_id').eq('id', id).single(),
		).signup_request_id;
		unwrap(
			await dbNoRLS
				.from('lesson_signup_requests')
				.update({ status: 'agreement_requested' })
				.eq('id', signupId)
				.select('id'),
		);
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrapError(
			await db.from('trial_lessons').update({ given_at: '2030-02-16T12:00:00.000Z' }).eq('id', id).select('id'),
		);
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('given_at').eq('id', id).single()).given_at,
		).toBeNull();
	});

	it('admin can cancel an active trial and hard-deletes linked agenda event', async () => {
		const id = await seedTrial();
		const signupId = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('signup_request_id').eq('id', id).single(),
		).signup_request_id;
		const [event] = unwrap(
			await dbNoRLS
				.from('agenda_events')
				.insert({
					title: 'Proefles',
					start_date: '2030-02-15',
					start_time: '15:00:00',
					owner_user_id: teacherUserId,
					source_type: 'trial_lesson',
					source_id: id,
				})
				.select('id'),
		);
		unwrap(await dbNoRLS.from('trial_lessons').update({ agenda_event_id: event.id }).eq('id', id).select('id'));
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		unwrap(
			await db
				.from('trial_lessons')
				.update({ cancelled_at: '2030-02-16T12:00:00.000Z' })
				.eq('id', id)
				.select('id'),
		);
		const row = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('cancelled_at, agenda_event_id').eq('id', id).single(),
		);
		expect(row.cancelled_at).toBe('2030-02-16T12:00:00+00:00');
		expect(row.agenda_event_id).toBeNull();
		expect(unwrap(await dbNoRLS.from('agenda_events').select('id').eq('id', event.id))).toHaveLength(0);
		const signup = unwrapSingleRow(
			await dbNoRLS.from('lesson_signup_requests').select('status').eq('id', signupId).single(),
		);
		expect(signup.status).toBe('pending');
	});

	it('privileged cannot cancel a trial after it was given', async () => {
		const id = await seedTrial();
		unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.update({ given_at: '2030-02-16T12:00:00.000Z' })
				.eq('id', id)
				.select('id'),
		);
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const error = unwrapError(
			await db
				.from('trial_lessons')
				.update({ cancelled_at: '2030-02-17T12:00:00.000Z' })
				.eq('id', id)
				.select('id'),
		);
		expect(error.code).toBe('22023');
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('cancelled_at').eq('id', id).single())
				.cancelled_at,
		).toBeNull();
	});
});

describe('trial_lessons active signup uniqueness', () => {
	it('blocks a second active trial and allows one after cancel', async () => {
		const signupRequestId = await seedSignupRequest();
		const firstId = unwrap(await dbNoRLS.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id'))[0]
			.id;
		seededTrialIds.push(firstId);

		const duplicate = unwrapError(
			await dbNoRLS.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id'),
		);
		expect(duplicate.code).toBe(PostgresErrorCodes.UNIQUE_VIOLATION);

		unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.update({ cancelled_at: '2030-02-16T12:00:00.000Z' })
				.eq('id', firstId)
				.select('id'),
		);
		const [second] = unwrap(await dbNoRLS.from('trial_lessons').insert(makeInsert(signupRequestId)).select('id'));
		seededTrialIds.push(second.id);
		expect(second.id).toBeTruthy();
	});
});

async function markTrialGiven(trialId: string): Promise<void> {
	unwrap(
		await dbNoRLS
			.from('trial_lessons')
			.update({ given_at: '2030-02-16T12:00:00.000Z' })
			.eq('id', trialId)
			.select('id'),
	);
}

describe('submit_trial_decision RPC', () => {
	it('confirm and decline update signup status after the trial was given', async () => {
		const confirmId = await seedTrial();
		await markTrialGiven(confirmId);
		const confirmSignupId = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('signup_request_id').eq('id', confirmId).single(),
		).signup_request_id;
		const studentDb = await createClientAs(TestUsers.STUDENT_009);
		unwrap(await studentDb.rpc('submit_trial_decision', { p_trial_id: confirmId, p_decision: 'confirm' }));
		const confirmed = unwrapSingleRow(
			await dbNoRLS
				.from('lesson_signup_requests')
				.select('status, student_decision_at')
				.eq('id', confirmSignupId)
				.single(),
		);
		expect(confirmed.status).toBe('agreement_requested');
		expect(confirmed.student_decision_at).not.toBeNull();

		const declineId = await seedTrial();
		await markTrialGiven(declineId);
		const declineSignupId = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('signup_request_id').eq('id', declineId).single(),
		).signup_request_id;
		unwrap(await studentDb.rpc('submit_trial_decision', { p_trial_id: declineId, p_decision: 'decline' }));
		const declined = unwrapSingleRow(
			await dbNoRLS
				.from('lesson_signup_requests')
				.select('status, student_decision_at')
				.eq('id', declineSignupId)
				.single(),
		);
		expect(declined.status).toBe('agreement_declined');
		expect(declined.student_decision_at).not.toBeNull();
	});

	it('rejects confirm before the trial was given and after staff cancel', async () => {
		const scheduledId = await seedTrial();
		const studentDb = await createClientAs(TestUsers.STUDENT_009);
		const tooEarly = unwrapError(
			await studentDb.rpc('submit_trial_decision', { p_trial_id: scheduledId, p_decision: 'confirm' }),
		);
		expect(tooEarly.code).toBe('22023');

		const cancelledId = await seedTrial();
		unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.update({ cancelled_at: '2030-02-16T12:00:00.000Z' })
				.eq('id', cancelledId)
				.select('id'),
		);
		unwrapError(await studentDb.rpc('submit_trial_decision', { p_trial_id: cancelledId, p_decision: 'confirm' }));
	});

	it('cancel withdraws a scheduled trial with agenda event and declines the signup', async () => {
		const trialId = await seedTrial();
		const signupId = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('signup_request_id').eq('id', trialId).single(),
		).signup_request_id;
		const [event] = unwrap(
			await dbNoRLS
				.from('agenda_events')
				.insert({
					title: 'Proefles',
					start_date: '2030-02-15',
					start_time: '15:00:00',
					owner_user_id: teacherUserId,
					source_type: 'trial_lesson',
					source_id: trialId,
				})
				.select('id'),
		);
		unwrap(
			await dbNoRLS.from('trial_lessons').update({ agenda_event_id: event.id }).eq('id', trialId).select('id'),
		);

		const studentDb = await createClientAs(TestUsers.STUDENT_009);
		unwrap(await studentDb.rpc('submit_trial_decision', { p_trial_id: trialId, p_decision: 'cancel' }));
		const trial = unwrapSingleRow(
			await dbNoRLS.from('trial_lessons').select('cancelled_at, agenda_event_id').eq('id', trialId).single(),
		);
		expect(trial.cancelled_at).not.toBeNull();
		expect(trial.agenda_event_id).toBeNull();
		expect(unwrap(await dbNoRLS.from('agenda_events').select('id').eq('id', event.id))).toHaveLength(0);
		const signup = unwrapSingleRow(
			await dbNoRLS
				.from('lesson_signup_requests')
				.select('status, student_decision_at')
				.eq('id', signupId)
				.single(),
		);
		expect(signup.status).toBe('agreement_declined');
		expect(signup.student_decision_at).not.toBeNull();
	});

	it('rejects cancel after the trial was given and for another student', async () => {
		const givenId = await seedTrial();
		await markTrialGiven(givenId);
		const studentDb = await createClientAs(TestUsers.STUDENT_009);
		const afterGiven = unwrapError(
			await studentDb.rpc('submit_trial_decision', { p_trial_id: givenId, p_decision: 'cancel' }),
		);
		expect(afterGiven.code).toBe('22023');

		const otherTrialId = await seedTrial();
		const otherStudentDb = await createClientAs(TestUsers.STUDENT_010);
		expectInsufficientPrivilege(
			unwrapError(
				await otherStudentDb.rpc('submit_trial_decision', { p_trial_id: otherTrialId, p_decision: 'cancel' }),
			),
		);
	});

	it('blocks another student and a second decision after agreement_requested', async () => {
		const trialId = await seedTrial();
		await markTrialGiven(trialId);
		const otherStudentDb = await createClientAs(TestUsers.STUDENT_010);
		expectInsufficientPrivilege(
			unwrapError(
				await otherStudentDb.rpc('submit_trial_decision', { p_trial_id: trialId, p_decision: 'confirm' }),
			),
		);

		const ownerDb = await createClientAs(TestUsers.STUDENT_009);
		unwrap(await ownerDb.rpc('submit_trial_decision', { p_trial_id: trialId, p_decision: 'confirm' }));
		const second = unwrapError(
			await ownerDb.rpc('submit_trial_decision', { p_trial_id: trialId, p_decision: 'decline' }),
		);
		expect(second.code).toBe('22023');
	});
});

describe('trial_lessons DELETE RLS', () => {
	it('teacher cannot delete their own assigned trial', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		expect(unwrap(await db.from('trial_lessons').delete().eq('id', id).select('id'))).toHaveLength(0);
		expect(unwrap(await dbNoRLS.from('trial_lessons').select('id').eq('id', id))).toEqual([{ id }]);
	});

	it('student cannot delete their own trial', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.STUDENT_009);
		expect(unwrap(await db.from('trial_lessons').delete().eq('id', id).select('id'))).toHaveLength(0);
		expect(unwrap(await dbNoRLS.from('trial_lessons').select('id').eq('id', id))).toEqual([{ id }]);
	});

	it('staff can delete', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.STAFF_ONE);
		expect(unwrap(await db.from('trial_lessons').delete().eq('id', id).select('id'))).toEqual([{ id }]);
		expect(unwrap(await dbNoRLS.from('trial_lessons').select('id').eq('id', id))).toHaveLength(0);
		seededTrialIds.splice(seededTrialIds.indexOf(id), 1);
	});

	it('admin can delete', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		expect(unwrap(await db.from('trial_lessons').delete().eq('id', id).select('id'))).toEqual([{ id }]);
		expect(unwrap(await dbNoRLS.from('trial_lessons').select('id').eq('id', id))).toHaveLength(0);
		seededTrialIds.splice(seededTrialIds.indexOf(id), 1);
	});
});
