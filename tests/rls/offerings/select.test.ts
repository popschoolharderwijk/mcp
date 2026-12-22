import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { OFFERINGS } from '../seed-data-constants';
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
 * offerings SELECT: all authenticated users can read the catalog.
 */

async function selectOfferings(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('offerings').select('id'));
	expect(data).toHaveLength(OFFERINGS.TOTAL);
	return data;
}

describe('RLS: offerings SELECT', () => {
	it('site_admin sees all offerings', async () => {
		await selectOfferings(TestUsers.SITE_ADMIN);
	});

	it('admin sees all offerings', async () => {
		await selectOfferings(TestUsers.ADMIN_ONE);
	});

	it('staff sees all offerings', async () => {
		await selectOfferings(TestUsers.STAFF_ONE);
	});

	it('teacher sees all offerings', async () => {
		await selectOfferings(TestUsers.TEACHER_ALICE);
	});

	it('student sees all offerings', async () => {
		await selectOfferings(TestUsers.STUDENT_001);
	});

	it('user without role sees all offerings', async () => {
		await selectOfferings(TestUsers.USER_001);
	});
});
