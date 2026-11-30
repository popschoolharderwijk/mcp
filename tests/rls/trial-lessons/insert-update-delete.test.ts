/**
 * RLS tests for trial_lessons INSERT/UPDATE/DELETE policies.
 * INSERT/DELETE: privileged only.
 * UPDATE: privileged any column (cancel hard-deletes agenda); teacher schedule or scheduled → given.
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { TrialLessonInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();
const lessonTypeId = fixtures.requireLessonTypeId('Gitaarles');

const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_009);
const teacherUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

function makeInsert(): TrialLessonInsert {
	return {
		student_user_id: studentUserId,
		teacher_user_id: teacherUserId,
		lesson_type_id: lessonTypeId,
		scheduled_date: '2030-02-15',
		scheduled_start_time: '15:00:00',
		duration_minutes: 30,
		status: 'scheduled',
	};
}

const seededIds: string[] = [];

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	unwrap(await dbNoRLS.from('trial_lessons').delete().in('id', seededIds).select('id'));
	await verifyState(initialState);
});

async function seedTrial(): Promise<string> {
	const [created] = unwrap(await dbNoRLS.from('trial_lessons').insert(makeInsert()).select('id'));
	seededIds.push(created.id);
	return created.id;
}

describe('trial_lessons INSERT RLS', () => {
	it('staff can insert', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const [row] = unwrap(await db.from('trial_lessons').insert(makeInsert()).select('id'));
		seededIds.push(row.id);
		expect(row.id).toBeTruthy();
	});

	it('teacher cannot insert', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		expectInsufficientPrivilege(unwrapError(await db.from('trial_lessons').insert(makeInsert()).select('id')));
	});

	it('student cannot insert', async () => {
		const db = await createClientAs(TestUsers.STUDENT_009);
		expectInsufficientPrivilege(unwrapError(await db.from('trial_lessons').insert(makeInsert()).select('id')));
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

	it('teacher can mark scheduled trial as given', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrap(await db.from('trial_lessons').update({ status: 'given' }).eq('id', id).select('id'));
		const row = unwrapSingleRow(
			await dbNoRLS
				.from('trial_lessons')
				.select('status, admin_processed_at, admin_processed_by')
				.eq('id', id)
				.single(),
		);
		expect(row.status).toBe('given');
		expect(row.admin_processed_at).toBeTruthy();
		expect(row.admin_processed_by).toBe(teacherUserId);
	});

	it('teacher cannot cancel via status update', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrapError(await db.from('trial_lessons').update({ status: 'cancelled' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('status').eq('id', id).single()).status).toBe(
			'scheduled',
		);
	});

	it('teacher cannot mark given when trial is not scheduled', async () => {
		const id = await seedTrial();
		unwrap(
			await dbNoRLS
				.from('trial_lessons')
				.update({ status: 'given', admin_processed_at: new Date().toISOString() })
				.eq('id', id)
				.select('id'),
		);
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		unwrapError(await db.from('trial_lessons').update({ status: 'agreement_requested' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('status').eq('id', id).single()).status).toBe(
			'given',
		);
	});

	it('other teacher cannot mark trial as given', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.TEACHER_BOB);
		expect(
			unwrap(await db.from('trial_lessons').update({ status: 'given' }).eq('id', id).select('id')),
		).toHaveLength(0);
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('status').eq('id', id).single()).status).toBe(
			'scheduled',
		);
	});

	it('student cannot update their own trial', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.STUDENT_009);
		expect(unwrap(await db.from('trial_lessons').update({ notes: 'x' }).eq('id', id).select('id'))).toHaveLength(0);
		expect(
			unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('notes').eq('id', id).single()).notes,
		).toBeNull();
	});

	it('admin can update', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		unwrap(await db.from('trial_lessons').update({ notes: 'updated' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('notes').eq('id', id).single()).notes).toBe(
			'updated',
		);
	});

	it('admin can mark scheduled trial as given', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		unwrap(await db.from('trial_lessons').update({ status: 'given' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('status').eq('id', id).single()).status).toBe(
			'given',
		);
	});

	it('admin can cancel scheduled trial and hard-deletes linked agenda event', async () => {
		const id = await seedTrial();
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
		unwrap(await db.from('trial_lessons').update({ status: 'cancelled' }).eq('id', id).select('id'));
		const row = unwrapSingleRow(
			await dbNoRLS
				.from('trial_lessons')
				.select('status, agenda_event_id, admin_processed_at, admin_processed_by')
				.eq('id', id)
				.single(),
		);
		expect(row.status).toBe('cancelled');
		expect(row.agenda_event_id).toBeNull();
		expect(row.admin_processed_at).toBeTruthy();
		expect(row.admin_processed_by).toBe(fixtures.requireUserId(TestUsers.ADMIN_ONE));
		expect(unwrap(await dbNoRLS.from('agenda_events').select('id').eq('id', event.id))).toHaveLength(0);
	});

	it('admin can mark given when trial is not scheduled', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		unwrap(await db.from('trial_lessons').update({ status: 'cancelled' }).eq('id', id).select('id'));
		unwrap(await db.from('trial_lessons').update({ status: 'given' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('status').eq('id', id).single()).status).toBe(
			'given',
		);
	});

	it('admin can cancel when trial is not scheduled or given', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		unwrap(await db.from('trial_lessons').update({ status: 'agreement_requested' }).eq('id', id).select('id'));
		unwrap(await db.from('trial_lessons').update({ status: 'cancelled' }).eq('id', id).select('id'));
		expect(unwrapSingleRow(await dbNoRLS.from('trial_lessons').select('status').eq('id', id).single()).status).toBe(
			'cancelled',
		);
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
	});

	it('admin can delete', async () => {
		const id = await seedTrial();
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		expect(unwrap(await db.from('trial_lessons').delete().eq('id', id).select('id'))).toEqual([{ id }]);
		expect(unwrap(await dbNoRLS.from('trial_lessons').select('id').eq('id', id))).toHaveLength(0);
	});
});
