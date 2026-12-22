import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAnon } from '../../db';
import type { OfferingInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { OFFERINGS } from '../seed-data-constants';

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
 * Public signup (/signup): anon may SELECT offerings for active lesson types.
 * INSERT is denied. UPDATE/DELETE match no rows under RLS (empty result, no error).
 */
describe('RLS: anonymous user – offerings', () => {
	it('anon can select offerings for active lesson types', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('offerings').select('id, is_active'));
		expect(data).toHaveLength(OFFERINGS.ACTIVE);
		for (const row of data) {
			expect(row.is_active).toBe(true);
		}
	});

	it('anon cannot insert offerings', async () => {
		const db = createClientAnon();
		const row: OfferingInsert = {
			lesson_type_id: fixtures.requireLessonTypeId('Gitaar'),
			name: 'Anon offering',
			payment_mode: 'subscription',
			min_participants: 1,
			max_participants: 1,
			event_mode: 'recurring',
			empty_class_policy: 'close',
			signup_policy: 'staff_assigned',
		};
		expectInsufficientPrivilege(unwrapError(await db.from('offerings').insert(row).select()));
	});

	it('anon update affects no offerings rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('offerings').update({ name: 'Hacked' }).neq('id', fakeId).select());
		expect(data).toHaveLength(0);
	});

	it('anon delete affects no offerings rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('offerings').delete().neq('id', fakeId).select());
		expect(data).toHaveLength(0);
	});
});
