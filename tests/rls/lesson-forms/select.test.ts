import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { LESSON_FORMS } from '../seed-data-constants';
import { type TestUser, TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

/**
 * lesson_forms SELECT: all authenticated users can read the catalog.
 */

async function selectLessonForms(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('lesson_forms').select('id'));
	expect(data).toHaveLength(LESSON_FORMS.TOTAL);
	return data;
}

describe('RLS: lesson_forms SELECT', () => {
	it('site_admin sees all lesson forms', async () => {
		await selectLessonForms(TestUsers.SITE_ADMIN);
	});

	it('admin sees all lesson forms', async () => {
		await selectLessonForms(TestUsers.ADMIN_ONE);
	});

	it('staff sees all lesson forms', async () => {
		await selectLessonForms(TestUsers.STAFF_ONE);
	});

	it('teacher sees all lesson forms', async () => {
		await selectLessonForms(TestUsers.TEACHER_ALICE);
	});

	it('student sees all lesson forms', async () => {
		await selectLessonForms(TestUsers.STUDENT_001);
	});

	it('user without role sees all lesson forms', async () => {
		await selectLessonForms(TestUsers.USER_001);
	});
});
