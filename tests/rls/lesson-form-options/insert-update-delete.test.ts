import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { LessonFormOptionInsert } from '../../types';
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
 * lesson_form_options RLS:
 *
 * SELECT: all authenticated can read.
 * INSERT / UPDATE / DELETE: only admin and site_admin.
 */

const lessonFormId = fixtures.requireLessonFormId('Gitaar', 'Privé');
const seededOptionId = fixtures.requireLessonFormOption(lessonFormId, 30, 'weekly').id;

function getOneOptionId(): string {
	return seededOptionId;
}

async function expectInsertBlocked(user: TestUser, payload: LessonFormOptionInsert) {
	const db = await createClientAs(user);
	expectInsufficientPrivilege(unwrapError(await db.from('lesson_form_options').insert(payload).select()));
}

async function expectUpdateBlocked(user: TestUser, optionId: string) {
	const db = await createClientAs(user);
	const data = unwrap(
		await db.from('lesson_form_options').update({ duration_minutes: 99 }).eq('id', optionId).select(),
	);
	expect(data).toHaveLength(0);
}

async function expectDeleteBlocked(user: TestUser, optionId: string) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('lesson_form_options').delete().eq('id', optionId).select());
	expect(data).toHaveLength(0);
}

async function insertOption(user: TestUser, payload: LessonFormOptionInsert) {
	const db = await createClientAs(user);
	const [row] = unwrap(await db.from('lesson_form_options').insert(payload).select());
	return {
		data: row,
		cleanup: async () => {
			unwrap(await db.from('lesson_form_options').delete().eq('id', row.id));
		},
	};
}

describe('RLS: lesson_form_options INSERT - blocked for non-admin roles', () => {
	const newOption: LessonFormOptionInsert = {
		lesson_form_id: lessonFormId,
		duration_minutes: 45,
		frequency: 'weekly',
		price_youth_cents: 2500,
		price_adult_cents: 3000,
	};

	it('user without role cannot insert lesson_form_option', async () => {
		await expectInsertBlocked(TestUsers.STUDENT_001, newOption);
	});

	it('teacher cannot insert lesson_form_option', async () => {
		await expectInsertBlocked(TestUsers.TEACHER_ALICE, newOption);
	});

	it('staff cannot insert lesson_form_option', async () => {
		await expectInsertBlocked(TestUsers.STAFF_ONE, newOption);
	});
});

describe('RLS: lesson_form_options INSERT - admin permissions', () => {
	const newOption: LessonFormOptionInsert = {
		lesson_form_id: lessonFormId,
		duration_minutes: 45,
		frequency: 'biweekly',
		price_youth_cents: 3000,
		price_adult_cents: 3600,
	};

	it('admin can insert lesson_form_option', async () => {
		const { cleanup } = await insertOption(TestUsers.ADMIN_ONE, newOption);
		await cleanup();
	});

	it('site_admin can insert lesson_form_option', async () => {
		const { cleanup } = await insertOption(TestUsers.SITE_ADMIN, newOption);
		await cleanup();
	});
});

describe('RLS: lesson_form_options UPDATE - blocked for non-admin roles', () => {
	it('user without role cannot update lesson_form_option', async () => {
		const optionId = await getOneOptionId();
		await expectUpdateBlocked(TestUsers.STUDENT_001, optionId);
	});

	it('teacher cannot update lesson_form_option', async () => {
		const optionId = await getOneOptionId();
		await expectUpdateBlocked(TestUsers.TEACHER_ALICE, optionId);
	});

	it('staff cannot update lesson_form_option', async () => {
		const optionId = await getOneOptionId();
		await expectUpdateBlocked(TestUsers.STAFF_ONE, optionId);
	});
});

describe('RLS: lesson_form_options UPDATE - admin permissions', () => {
	it('admin can update lesson_form_option', async () => {
		const { cleanup, data } = await insertOption(TestUsers.ADMIN_ONE, {
			lesson_form_id: lessonFormId,
			duration_minutes: 75,
			frequency: 'weekly',
			price_youth_cents: 2000,
			price_adult_cents: 2400,
		});
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const updated = unwrap(
			await db.from('lesson_form_options').update({ duration_minutes: 80 }).eq('id', data.id).select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].duration_minutes).toBe(80);
		await cleanup();
	});

	it('site_admin can update lesson_form_option', async () => {
		const { cleanup, data } = await insertOption(TestUsers.SITE_ADMIN, {
			lesson_form_id: lessonFormId,
			duration_minutes: 75,
			frequency: 'monthly',
			price_youth_cents: 2200,
			price_adult_cents: 2600,
		});
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const updated = unwrap(
			await db.from('lesson_form_options').update({ price_youth_cents: 2800 }).eq('id', data.id).select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].price_youth_cents).toBe(2800);
		await cleanup();
	});
});

describe('RLS: lesson_form_options DELETE - blocked for non-admin roles', () => {
	it('user without role cannot delete lesson_form_option', async () => {
		const optionId = await getOneOptionId();
		await expectDeleteBlocked(TestUsers.STUDENT_001, optionId);
	});

	it('teacher cannot delete lesson_form_option', async () => {
		const optionId = await getOneOptionId();
		await expectDeleteBlocked(TestUsers.TEACHER_ALICE, optionId);
	});

	it('staff cannot delete lesson_form_option', async () => {
		const optionId = await getOneOptionId();
		await expectDeleteBlocked(TestUsers.STAFF_ONE, optionId);
	});
});

describe('RLS: lesson_form_options DELETE - admin permissions', () => {
	it('admin can delete lesson_form_option', async () => {
		const { data } = await insertOption(TestUsers.ADMIN_ONE, {
			lesson_form_id: lessonFormId,
			duration_minutes: 90,
			frequency: 'weekly',
			price_youth_cents: 3500,
			price_adult_cents: 4200,
		});
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const deleted = unwrap(await db.from('lesson_form_options').delete().eq('id', data.id).select());
		expect(deleted).toHaveLength(1);
		expect(deleted[0].id).toBe(data.id);
	});

	it('site_admin can delete lesson_form_option', async () => {
		const { data } = await insertOption(TestUsers.SITE_ADMIN, {
			lesson_form_id: lessonFormId,
			duration_minutes: 120,
			frequency: 'daily',
			price_youth_cents: 4000,
			price_adult_cents: 4800,
		});
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const deleted = unwrap(await db.from('lesson_form_options').delete().eq('id', data.id).select());
		expect(deleted).toHaveLength(1);
		expect(deleted[0].id).toBe(data.id);
	});
});

describe('RLS: lesson_form_options seed row is intact after write probes', () => {
	it('bypass client still sees the seeded guitar Privé 30-minute weekly option', async () => {
		const rows = unwrap(await dbNoRLS.from('lesson_form_options').select('id').eq('id', seededOptionId));
		expect(rows).toEqual([{ id: seededOptionId }]);
	});
});
