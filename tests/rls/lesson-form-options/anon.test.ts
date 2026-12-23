import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAnon } from '../../db';
import type { LessonFormOptionInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { LESSON_FORM_OPTIONS } from '../seed-data-constants';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const fakeId = '00000000-0000-0000-0000-000000000001';

/**
 * Public signup (/signup): anon may SELECT options for active lesson forms.
 * INSERT is denied. UPDATE/DELETE match no rows under RLS (empty result, no error).
 */
describe('RLS: anonymous user – lesson_form_options', () => {
	it('anon can select lesson_form_options for active lesson forms', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('lesson_form_options').select('id'));
		expect(data).toHaveLength(LESSON_FORM_OPTIONS.TOTAL);
	});

	it('anon cannot insert lesson_form_options', async () => {
		const db = createClientAnon();
		const row: LessonFormOptionInsert = {
			lesson_form_id: fakeId,
			duration_minutes: 60,
			frequency: 'weekly',
			price_youth_cents: 1000,
			price_adult_cents: 1200,
		};
		expectInsufficientPrivilege(unwrapError(await db.from('lesson_form_options').insert(row).select()));
	});

	it('anon update affects no lesson_form_options rows', async () => {
		const db = createClientAnon();
		const data = unwrap(
			await db.from('lesson_form_options').update({ price_youth_cents: 99 }).neq('id', fakeId).select(),
		);
		expect(data).toHaveLength(0);
	});

	it('anon delete affects no lesson_form_options rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('lesson_form_options').delete().neq('id', fakeId).select());
		expect(data).toHaveLength(0);
	});
});
