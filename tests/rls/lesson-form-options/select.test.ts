import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { LESSON_FORM_OPTIONS } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

describe('RLS: lesson_form_options SELECT', () => {
	it('authenticated student can read full guitar Privé option grid (matches seed)', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const dbNoRLS = createClientBypassRLS();
		const lessonFormId = fixtures.requireLessonFormId('Gitaar', 'Privé');

		const expectedIds = unwrap(
			await dbNoRLS.from('lesson_form_options').select('id').eq('lesson_form_id', lessonFormId),
		);
		expect(expectedIds).toHaveLength(LESSON_FORM_OPTIONS.FULL_GRID_ROW_COUNT);

		const data = unwrap(await db.from('lesson_form_options').select('id').eq('lesson_form_id', lessonFormId));
		expect(data.map((r) => r.id).sort()).toEqual(expectedIds.map((r) => r.id).sort());
	});
});
