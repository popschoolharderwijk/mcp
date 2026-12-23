import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { LESSON_TYPE_LESSON_FORMS } from '../seed-data-constants';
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
 * lesson_type_lesson_forms SELECT: all authenticated users can read the catalog links.
 */

async function selectLessonTypeLessonForms(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('lesson_type_lesson_forms').select('lesson_type_id, lesson_form_id'));
	expect(data).toHaveLength(LESSON_TYPE_LESSON_FORMS.TOTAL);
	return data;
}

describe('RLS: lesson_type_lesson_forms SELECT', () => {
	it('site_admin sees all lesson type lesson form links', async () => {
		await selectLessonTypeLessonForms(TestUsers.SITE_ADMIN);
	});

	it('admin sees all lesson type lesson form links', async () => {
		await selectLessonTypeLessonForms(TestUsers.ADMIN_ONE);
	});

	it('staff sees all lesson type lesson form links', async () => {
		await selectLessonTypeLessonForms(TestUsers.STAFF_ONE);
	});

	it('teacher sees all lesson type lesson form links', async () => {
		await selectLessonTypeLessonForms(TestUsers.TEACHER_ALICE);
	});

	it('student sees all lesson type lesson form links', async () => {
		await selectLessonTypeLessonForms(TestUsers.STUDENT_001);
	});

	it('user without role sees all lesson type lesson form links', async () => {
		await selectLessonTypeLessonForms(TestUsers.USER_001);
	});
});
