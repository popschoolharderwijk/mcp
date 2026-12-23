import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAnon } from '../../db';
import type { LessonTypeLessonFormInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { LESSON_TYPE_LESSON_FORMS } from '../seed-data-constants';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

/**
 * Public signup (/signup): anon may SELECT active links for active lesson types and forms.
 * INSERT is denied. UPDATE/DELETE match no rows under RLS (empty result, no error).
 */
describe('RLS: anonymous user – lesson_type_lesson_forms', () => {
	it('anon can select active lesson type lesson form links', async () => {
		const db = createClientAnon();
		const data = unwrap(
			await db.from('lesson_type_lesson_forms').select('lesson_type_id, lesson_form_id, is_active'),
		);
		expect(data).toHaveLength(LESSON_TYPE_LESSON_FORMS.ACTIVE);
		for (const row of data) {
			expect(row.is_active).toBe(true);
		}
	});

	it('anon cannot insert lesson_type_lesson_forms', async () => {
		const db = createClientAnon();
		const row: LessonTypeLessonFormInsert = {
			lesson_type_id: fixtures.requireLessonTypeId('Gitaar'),
			lesson_form_id: fixtures.requireLessonFormByName('Bandcoaching').id,
		};
		expectInsufficientPrivilege(unwrapError(await db.from('lesson_type_lesson_forms').insert(row).select()));
	});

	it('anon update affects no lesson_type_lesson_forms rows', async () => {
		const db = createClientAnon();
		const data = unwrap(
			await db.from('lesson_type_lesson_forms').update({ is_active: false }).eq('is_active', true).select(),
		);
		expect(data).toHaveLength(0);
	});

	it('anon delete affects no lesson_type_lesson_forms rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('lesson_type_lesson_forms').delete().eq('is_active', true).select());
		expect(data).toHaveLength(0);
	});
});
