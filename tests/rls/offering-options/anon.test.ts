import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAnon } from '../../db';
import type { OfferingOptionInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { OFFERING_OPTIONS } from '../seed-data-constants';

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
 * Public signup (/signup): anon may SELECT options for active offerings.
 * INSERT is denied. UPDATE/DELETE match no rows under RLS (empty result, no error).
 */
describe('RLS: anonymous user – offering_options', () => {
	it('anon can select offering_options for active offerings', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('offering_options').select('id'));
		expect(data).toHaveLength(OFFERING_OPTIONS.TOTAL);
	});

	it('anon cannot insert offering_options', async () => {
		const db = createClientAnon();
		const row: OfferingOptionInsert = {
			offering_id: fakeId,
			duration_minutes: 60,
			frequency: 'weekly',
			price_youth_cents: 1000,
			price_adult_cents: 1200,
		};
		expectInsufficientPrivilege(unwrapError(await db.from('offering_options').insert(row).select()));
	});

	it('anon update affects no offering_options rows', async () => {
		const db = createClientAnon();
		const data = unwrap(
			await db.from('offering_options').update({ price_youth_cents: 99 }).neq('id', fakeId).select(),
		);
		expect(data).toHaveLength(0);
	});

	it('anon delete affects no offering_options rows', async () => {
		const db = createClientAnon();
		const data = unwrap(await db.from('offering_options').delete().neq('id', fakeId).select());
		expect(data).toHaveLength(0);
	});
});
