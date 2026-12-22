import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import type { OfferingInsert } from '../../types';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import type { TestUser } from '../test-users';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

const dbNoRLS = createClientBypassRLS();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

/**
 * offerings RLS:
 * SELECT: all authenticated.
 * INSERT / UPDATE / DELETE: only admin and site_admin.
 */

const lessonTypeId = fixtures.requireLessonTypeId('Gitaar');
const seededOfferingId = fixtures.requireOfferingId('Gitaar', '1-op-1');

function tempOffering(name: string): OfferingInsert {
	return {
		lesson_type_id: lessonTypeId,
		name,
		payment_mode: 'subscription',
		min_participants: 1,
		max_participants: 1,
		event_mode: 'recurring',
		empty_class_policy: 'close',
		signup_policy: 'staff_assigned',
		is_active: true,
	};
}

async function expectInsertBlocked(user: TestUser, payload: OfferingInsert) {
	const db = await createClientAs(user);
	expectInsufficientPrivilege(unwrapError(await db.from('offerings').insert(payload).select()));
}

async function expectUpdateBlocked(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('offerings').update({ name: 'Hacked' }).eq('id', seededOfferingId).select());
	expect(data).toHaveLength(0);
}

async function expectDeleteBlocked(user: TestUser) {
	const db = await createClientAs(user);
	const data = unwrap(await db.from('offerings').delete().eq('id', seededOfferingId).select());
	expect(data).toHaveLength(0);
}

async function insertOffering(user: TestUser, payload: OfferingInsert) {
	const db = await createClientAs(user);
	const [row] = unwrap(await db.from('offerings').insert(payload).select());
	return {
		data: row,
		cleanup: async () => {
			unwrap(await db.from('offerings').delete().eq('id', row.id));
		},
	};
}

describe('RLS: offerings INSERT - blocked for non-admin roles', () => {
	it('student cannot insert offering', async () => {
		await expectInsertBlocked(TestUsers.STUDENT_001, tempOffering('RLS student offering'));
	});

	it('teacher cannot insert offering', async () => {
		await expectInsertBlocked(TestUsers.TEACHER_ALICE, tempOffering('RLS teacher offering'));
	});

	it('staff cannot insert offering', async () => {
		await expectInsertBlocked(TestUsers.STAFF_ONE, tempOffering('RLS staff offering'));
	});
});

describe('RLS: offerings INSERT - admin permissions', () => {
	it('admin can insert offering', async () => {
		const { cleanup } = await insertOffering(TestUsers.ADMIN_ONE, tempOffering('Admin RLS offering'));
		await cleanup();
	});

	it('site_admin can insert offering', async () => {
		const { cleanup } = await insertOffering(TestUsers.SITE_ADMIN, tempOffering('Site admin RLS offering'));
		await cleanup();
	});
});

describe('RLS: offerings UPDATE - blocked for non-admin roles', () => {
	it('student cannot update offering', async () => {
		await expectUpdateBlocked(TestUsers.STUDENT_001);
	});

	it('teacher cannot update offering', async () => {
		await expectUpdateBlocked(TestUsers.TEACHER_ALICE);
	});

	it('staff cannot update offering', async () => {
		await expectUpdateBlocked(TestUsers.STAFF_ONE);
	});
});

describe('RLS: offerings UPDATE - admin permissions', () => {
	it('admin can update offering', async () => {
		const { cleanup, data } = await insertOffering(TestUsers.ADMIN_ONE, tempOffering('Admin update offering'));
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const updated = unwrap(
			await db.from('offerings').update({ name: 'Admin updated offering' }).eq('id', data.id).select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].name).toBe('Admin updated offering');
		await cleanup();
	});

	it('site_admin can update offering', async () => {
		const { cleanup, data } = await insertOffering(
			TestUsers.SITE_ADMIN,
			tempOffering('Site admin update offering'),
		);
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const updated = unwrap(
			await db.from('offerings').update({ name: 'Site admin updated offering' }).eq('id', data.id).select(),
		);
		expect(updated).toHaveLength(1);
		expect(updated[0].name).toBe('Site admin updated offering');
		await cleanup();
	});
});

describe('RLS: offerings DELETE - blocked for non-admin roles', () => {
	it('student cannot delete offering', async () => {
		await expectDeleteBlocked(TestUsers.STUDENT_001);
	});

	it('teacher cannot delete offering', async () => {
		await expectDeleteBlocked(TestUsers.TEACHER_ALICE);
	});

	it('staff cannot delete offering', async () => {
		await expectDeleteBlocked(TestUsers.STAFF_ONE);
	});
});

describe('RLS: offerings DELETE - admin permissions', () => {
	it('admin can delete offering', async () => {
		const { data } = await insertOffering(TestUsers.ADMIN_ONE, tempOffering('Admin delete offering'));
		const db = await createClientAs(TestUsers.ADMIN_ONE);
		const deleted = unwrap(await db.from('offerings').delete().eq('id', data.id).select());
		expect(deleted).toHaveLength(1);
		expect(deleted[0].id).toBe(data.id);
	});

	it('site_admin can delete offering', async () => {
		const { data } = await insertOffering(TestUsers.SITE_ADMIN, tempOffering('Site admin delete offering'));
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const deleted = unwrap(await db.from('offerings').delete().eq('id', data.id).select());
		expect(deleted).toHaveLength(1);
		expect(deleted[0].id).toBe(data.id);
	});
});

describe('RLS: offerings seed row is intact after write probes', () => {
	it('bypass client still sees the seeded Gitaar 1-op-1 offering', async () => {
		const rows = unwrap(await dbNoRLS.from('offerings').select('id').eq('id', seededOfferingId));
		expect(rows).toEqual([{ id: seededOfferingId }]);
	});
});
