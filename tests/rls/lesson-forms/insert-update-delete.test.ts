import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { LessonFormInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import type { TestUser } from '../test-users';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

/**
 * lesson_forms RLS:
 * SELECT: all authenticated.
 * INSERT / UPDATE / DELETE: only admin and site_admin.
 */

const seededLessonFormId = fixtures.requireLessonFormId('Gitaar', 'Privé');

function tempLessonForm(name: string): LessonFormInsert {
	return {
		name,
		payment_mode: 'subscription',
		min_participants: 1,
		max_participants: 1,
		event_mode: 'recurring',
		empty_class_policy: 'close',
		signup_policy: 'staff_assigned',
		is_active: true,
	};
}

async function expectInsertBlocked(user: TestUser, payload: LessonFormInsert) {
	const db = await createClientAs(user);
	expectInsufficientPrivilege(unwrapError(await db.from('lesson_forms').insert(payload).select()));
}

async function expectUpdateBlocked(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('lesson_forms').update({ name: 'Hacked' }).eq('id', seededLessonFormId).select());
	expect(data).toHaveLength(0);
}

async function expectDeleteBlocked(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('lesson_forms').delete().eq('id', seededLessonFormId).select());
	expect(data).toHaveLength(0);
}

async function insertLessonForm(user: TestUser, payload: LessonFormInsert) {
	const db = await createClientAs(user);
	const [row] = unwrap(await db.from('lesson_forms').insert(payload).select());
	return {
		data: row,
		cleanup: async () => {
			unwrap(await db.from('lesson_forms').delete().eq('id', row.id));
		},
	};
}

describe('RLS: lesson_forms INSERT - blocked for non-admin roles', () => {
	it('student cannot insert lesson form', async () => {
		await expectInsertBlocked(TestUsers.STUDENT_001, tempLessonForm('RLS temp form student'));
	});

	it('teacher cannot insert lesson form', async () => {
		await expectInsertBlocked(TestUsers.TEACHER_ALICE, tempLessonForm('RLS temp form teacher'));
	});

	it('staff cannot insert lesson form', async () => {
		await expectInsertBlocked(TestUsers.STAFF_ONE, tempLessonForm('RLS temp form staff'));
	});
});

describe('RLS: lesson_forms INSERT - admin permissions', () => {
	it('admin can insert lesson form', async () => {
		const { cleanup } = await insertLessonForm(TestUsers.ADMIN_ONE, tempLessonForm('RLS temp form admin insert'));
		await cleanup();
	});

	it('site_admin can insert lesson form', async () => {
		const { cleanup } = await insertLessonForm(
			TestUsers.SITE_ADMIN,
			tempLessonForm('RLS temp form site admin insert'),
		);
		await cleanup();
	});
});

describe('RLS: lesson_forms UPDATE - blocked for non-admin roles', () => {
	it('student cannot update lesson form', async () => {
		await expectUpdateBlocked(TestUsers.STUDENT_001);
	});

	it('teacher cannot update lesson form', async () => {
		await expectUpdateBlocked(TestUsers.TEACHER_ALICE);
	});

	it('staff cannot update lesson form', async () => {
		await expectUpdateBlocked(TestUsers.STAFF_ONE);
	});
});

describe('RLS: lesson_forms UPDATE - admin permissions', () => {
	it('admin can update lesson form', async () => {
		const { cleanup, data } = await insertLessonForm(
			TestUsers.ADMIN_ONE,
			tempLessonForm('RLS temp form admin update'),
		);
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const updated = unwrap(
			await db.from('lesson_forms').update({ name: 'RLS temp form admin updated' }).eq('id', data.id).select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].name).toBe('RLS temp form admin updated');
		await cleanup();
	});

	it('site_admin can update lesson form', async () => {
		const { cleanup, data } = await insertLessonForm(
			TestUsers.SITE_ADMIN,
			tempLessonForm('RLS temp form site admin update'),
		);
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const updated = unwrap(
			await db
				.from('lesson_forms')
				.update({ name: 'RLS temp form site admin updated' })
				.eq('id', data.id)
				.select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].name).toBe('RLS temp form site admin updated');
		await cleanup();
	});
});

describe('RLS: lesson_forms DELETE - blocked for non-admin roles', () => {
	it('student cannot delete lesson form', async () => {
		await expectDeleteBlocked(TestUsers.STUDENT_001);
	});

	it('teacher cannot delete lesson form', async () => {
		await expectDeleteBlocked(TestUsers.TEACHER_ALICE);
	});

	it('staff cannot delete lesson form', async () => {
		await expectDeleteBlocked(TestUsers.STAFF_ONE);
	});
});

describe('RLS: lesson_forms DELETE - admin permissions', () => {
	it('admin can delete lesson form', async () => {
		const { data } = await insertLessonForm(TestUsers.ADMIN_ONE, tempLessonForm('RLS temp form admin delete'));
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const deleted = unwrap(await db.from('lesson_forms').delete().eq('id', data.id).select());
		expect(deleted).toHaveLength(1);
		expect(deleted[0].id).toBe(data.id);
	});

	it('site_admin can delete lesson form', async () => {
		const { data } = await insertLessonForm(
			TestUsers.SITE_ADMIN,
			tempLessonForm('RLS temp form site admin delete'),
		);
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const deleted = unwrap(await db.from('lesson_forms').delete().eq('id', data.id).select());
		expect(deleted).toHaveLength(1);
		expect(deleted[0].id).toBe(data.id);
	});
});

describe('RLS: lesson_forms seed row is intact after write probes', () => {
	it('bypass client still sees the seeded Privé lesson form', async () => {
		const rows = unwrap(await dbNoRLS.from('lesson_forms').select('id').eq('id', seededLessonFormId));
		expect(rows).toEqual([{ id: seededLessonFormId }]);
	});
});
