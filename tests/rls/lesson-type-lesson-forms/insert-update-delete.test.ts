import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { LessonTypeLessonFormInsert } from '../../types';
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
 * lesson_type_lesson_forms RLS:
 * SELECT: all authenticated.
 * INSERT / UPDATE / DELETE: only admin and site_admin.
 */

const seededLessonTypeId = fixtures.requireLessonTypeId('Gitaar');
const seededLessonFormId = fixtures.requireLessonFormId('Gitaar', 'Privé');
const unlinkedLessonTypeId = fixtures.requireLessonTypeId('Gitaar');
const unlinkedLessonFormId = fixtures.requireLessonFormByName('Bandcoaching').id;

function tempLink(): LessonTypeLessonFormInsert {
	return {
		lesson_type_id: unlinkedLessonTypeId,
		lesson_form_id: unlinkedLessonFormId,
		is_active: true,
	};
}

async function expectInsertBlocked(user: TestUser, payload: LessonTypeLessonFormInsert) {
	const db = await createClientAs(user);
	expectInsufficientPrivilege(unwrapError(await db.from('lesson_type_lesson_forms').insert(payload).select()));
}

async function expectUpdateBlocked(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(
		await db
			.from('lesson_type_lesson_forms')
			.update({ is_active: false })
			.eq('lesson_type_id', seededLessonTypeId)
			.eq('lesson_form_id', seededLessonFormId)
			.select(),
	);
	expect(data).toHaveLength(0);
}

async function expectDeleteBlocked(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(
		await db
			.from('lesson_type_lesson_forms')
			.delete()
			.eq('lesson_type_id', seededLessonTypeId)
			.eq('lesson_form_id', seededLessonFormId)
			.select(),
	);
	expect(data).toHaveLength(0);
}

async function insertLink(user: TestUser, payload: LessonTypeLessonFormInsert) {
	const db = await createClientAs(user);
	const [row] = unwrap(await db.from('lesson_type_lesson_forms').insert(payload).select());
	return {
		data: row,
		cleanup: async () => {
			unwrap(
				await db
					.from('lesson_type_lesson_forms')
					.delete()
					.eq('lesson_type_id', row.lesson_type_id)
					.eq('lesson_form_id', row.lesson_form_id),
			);
		},
	};
}

describe('RLS: lesson_type_lesson_forms INSERT - blocked for non-admin roles', () => {
	it('student cannot insert lesson type lesson form link', async () => {
		await expectInsertBlocked(TestUsers.STUDENT_001, tempLink());
	});

	it('teacher cannot insert lesson type lesson form link', async () => {
		await expectInsertBlocked(TestUsers.TEACHER_ALICE, tempLink());
	});

	it('staff cannot insert lesson type lesson form link', async () => {
		await expectInsertBlocked(TestUsers.STAFF_ONE, tempLink());
	});
});

describe('RLS: lesson_type_lesson_forms INSERT - admin permissions', () => {
	it('admin can insert lesson type lesson form link', async () => {
		const { cleanup } = await insertLink(TestUsers.ADMIN_ONE, tempLink());
		await cleanup();
	});

	it('site_admin can insert lesson type lesson form link', async () => {
		const { cleanup } = await insertLink(TestUsers.SITE_ADMIN, tempLink());
		await cleanup();
	});
});

describe('RLS: lesson_type_lesson_forms UPDATE - blocked for non-admin roles', () => {
	it('student cannot update lesson type lesson form link', async () => {
		await expectUpdateBlocked(TestUsers.STUDENT_001);
	});

	it('teacher cannot update lesson type lesson form link', async () => {
		await expectUpdateBlocked(TestUsers.TEACHER_ALICE);
	});

	it('staff cannot update lesson type lesson form link', async () => {
		await expectUpdateBlocked(TestUsers.STAFF_ONE);
	});
});

describe('RLS: lesson_type_lesson_forms UPDATE - admin permissions', () => {
	it('admin can update lesson type lesson form link', async () => {
		const { cleanup, data } = await insertLink(TestUsers.ADMIN_ONE, tempLink());
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const updated = unwrap(
			await db
				.from('lesson_type_lesson_forms')
				.update({ is_active: false })
				.eq('lesson_type_id', data.lesson_type_id)
				.eq('lesson_form_id', data.lesson_form_id)
				.select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].is_active).toBe(false);
		await cleanup();
	});

	it('site_admin can update lesson type lesson form link', async () => {
		const { cleanup, data } = await insertLink(TestUsers.SITE_ADMIN, tempLink());
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const updated = unwrap(
			await db
				.from('lesson_type_lesson_forms')
				.update({ is_active: false })
				.eq('lesson_type_id', data.lesson_type_id)
				.eq('lesson_form_id', data.lesson_form_id)
				.select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].is_active).toBe(false);
		await cleanup();
	});
});

describe('RLS: lesson_type_lesson_forms DELETE - blocked for non-admin roles', () => {
	it('student cannot delete lesson type lesson form link', async () => {
		await expectDeleteBlocked(TestUsers.STUDENT_001);
	});

	it('teacher cannot delete lesson type lesson form link', async () => {
		await expectDeleteBlocked(TestUsers.TEACHER_ALICE);
	});

	it('staff cannot delete lesson type lesson form link', async () => {
		await expectDeleteBlocked(TestUsers.STAFF_ONE);
	});
});

describe('RLS: lesson_type_lesson_forms DELETE - admin permissions', () => {
	it('admin can delete lesson type lesson form link', async () => {
		const { data } = await insertLink(TestUsers.ADMIN_ONE, tempLink());
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const deleted = unwrap(
			await db
				.from('lesson_type_lesson_forms')
				.delete()
				.eq('lesson_type_id', data.lesson_type_id)
				.eq('lesson_form_id', data.lesson_form_id)
				.select(),
		);
		expect(deleted).toHaveLength(1);
		expect(deleted[0].lesson_type_id).toBe(data.lesson_type_id);
		expect(deleted[0].lesson_form_id).toBe(data.lesson_form_id);
	});

	it('site_admin can delete lesson type lesson form link', async () => {
		const { data } = await insertLink(TestUsers.SITE_ADMIN, tempLink());
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const deleted = unwrap(
			await db
				.from('lesson_type_lesson_forms')
				.delete()
				.eq('lesson_type_id', data.lesson_type_id)
				.eq('lesson_form_id', data.lesson_form_id)
				.select(),
		);
		expect(deleted).toHaveLength(1);
		expect(deleted[0].lesson_type_id).toBe(data.lesson_type_id);
		expect(deleted[0].lesson_form_id).toBe(data.lesson_form_id);
	});
});

describe('RLS: lesson_type_lesson_forms seed row is intact after write probes', () => {
	it('bypass client still sees the seeded guitar Privé link', async () => {
		const rows = unwrap(
			await dbNoRLS
				.from('lesson_type_lesson_forms')
				.select('lesson_type_id, lesson_form_id, is_active')
				.eq('lesson_type_id', seededLessonTypeId)
				.eq('lesson_form_id', seededLessonFormId),
		);
		expect(rows).toEqual([
			{ lesson_type_id: seededLessonTypeId, lesson_form_id: seededLessonFormId, is_active: true },
		]);
	});
});
