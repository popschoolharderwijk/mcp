import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { OFFERING_OPTIONS } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

describe('RLS: offering_options SELECT', () => {
	it('authenticated student can read full Gitaar 1-op-1 option grid (matches seed)', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const dbNoRLS = createClientBypassRLS();
		const offeringId = fixtures.requireOfferingId('Gitaar', '1-op-1');

		const expectedIds = unwrap(await dbNoRLS.from('offering_options').select('id').eq('offering_id', offeringId));
		expect(expectedIds).toHaveLength(OFFERING_OPTIONS.FULL_GRID_ROW_COUNT);

		const data = unwrap(await db.from('offering_options').select('id').eq('offering_id', offeringId));
		expect(data.map((r) => r.id).sort()).toEqual(expectedIds.map((r) => r.id).sort());
	});
});
