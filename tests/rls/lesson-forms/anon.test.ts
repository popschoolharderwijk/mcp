import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAnon } from '../../db';
import type { LessonFormInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { LESSON_FORMS } from '../seed-data-constants';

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
 * Public signup (/signup): anon may SELECT active lesson forms.
 * INSERT is denied. UPDATE/DELETE match no rows under RLS (empty result, no error).
 */
describe('RLS: anonymous user – lesson_forms', () => {
	it('anon can select active lesson forms', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('lesson_forms').select('id, is_active'));
		expect(data).toHaveLength(LESSON_FORMS.ACTIVE);
		for (const row of data) {
			expect(row.is_active).toBe(true);
		}
	});

	it('anon cannot insert lesson forms', async () => {
		const db = createClientAnon();
		const row: LessonFormInsert = {
			name: 'RLS temp form anon',
			payment_mode: 'subscription',
			min_participants: 1,
			max_participants: 1,
			event_mode: 'recurring',
			empty_class_policy: 'close',
			signup_policy: 'staff_assigned',
		};
		expectInsufficientPrivilege(unwrapError(await db.from('lesson_forms').insert(row).select()));
	});

	it('anon update affects no lesson forms rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('lesson_forms').update({ name: 'Hacked' }).neq('id', fakeId).select());
		expect(data).toHaveLength(0);
	});

	it('anon delete affects no lesson forms rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('lesson_forms').delete().neq('id', fakeId).select());
		expect(data).toHaveLength(0);
	});
});
