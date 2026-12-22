import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { formatDateToDb } from '../../../src/lib/date/date-format';
import { createClientAs, createClientBypassRLS } from '../../db';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { deleteTempScheduledClass, fixtures, scheduledClassInsertFromSlot, type TempClassSlot } from '../fixtures';
import { SCHEDULED_CLASSES } from '../seed-data-constants';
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
 * scheduled_classes writes: privileged (staff/admin/site_admin) only.
 * The class teacher and seated students are blocked too.
 */

const dbNoRLS = createClientBypassRLS();

/** Thursday 14:00 with Eve; dates far in the future so no seed overlap. */
const TEMP_SLOT: TempClassSlot = {
	teacherUserId: fixtures.requireTeacherId(TestUsers.TEACHER_EVE),
	lessonTypeName: 'Band',
	offeringName: 'Spelen in een band',
	durationMinutes: 60,
	frequency: 'biweekly',
	dayOfWeek: 4,
	startTime: '14:00',
	startDate: formatDateToDb(new Date(2030, 0, 10)),
};

const TEMP_CLASS = scheduledClassInsertFromSlot(TEMP_SLOT);

const NON_PRIVILEGED_USERS: TestUser[] = [
	TestUsers.TEACHER_EVE,
	TestUsers.TEACHER_ALICE,
	TestUsers.STUDENT_001,
	TestUsers.USER_001,
];

const PRIVILEGED_USERS: TestUser[] = [TestUsers.STAFF_ONE, TestUsers.ADMIN_ONE, TestUsers.SITE_ADMIN];

describe('RLS: scheduled_classes writes - blocked for non-privileged', () => {
	for (const user of NON_PRIVILEGED_USERS) {
		it(`${user} cannot insert a scheduled class`, async () => {
			const db = await createClientAs(user);
			expectInsufficientPrivilege(unwrapError(await db.from('scheduled_classes').insert(TEMP_CLASS).select()));
		});

		it(`${user} cannot update the seeded Band class`, async () => {
			const db = await createClientAs(user);
			const data = unwrap(
				await db
					.from('scheduled_classes')
					.update({ start_time: '15:00' })
					.eq('id', SCHEDULED_CLASSES.BAND_ID)
					.select('id'),
			);
			expect(data).toHaveLength(0);
		});

		it(`${user} cannot delete the seeded Band class`, async () => {
			const db = await createClientAs(user);
			const data = unwrap(
				await db.from('scheduled_classes').delete().eq('id', SCHEDULED_CLASSES.BAND_ID).select('id'),
			);
			expect(data).toHaveLength(0);
		});
	}
});

describe('RLS: scheduled_classes writes - privileged allowed', () => {
	for (const user of PRIVILEGED_USERS) {
		it(`${user} can insert, update and delete a scheduled class`, async () => {
			const db = await createClientAs(user);
			const [inserted] = unwrap(
				await db.from('scheduled_classes').insert(TEMP_CLASS).select('id, start_time, teacher_user_id'),
			);
			try {
				const updated = unwrap(
					await db
						.from('scheduled_classes')
						.update({ start_time: '15:00' })
						.eq('id', inserted.id)
						.select('start_time'),
				);
				const deleted = unwrap(await db.from('scheduled_classes').delete().eq('id', inserted.id).select('id'));

				expect(inserted.teacher_user_id).toBe(TEMP_CLASS.teacher_user_id);
				expect(updated).toEqual([{ start_time: '15:00:00' }]);
				expect(deleted).toEqual([{ id: inserted.id }]);
			} finally {
				await deleteTempScheduledClass(inserted.id);
			}
		});
	}
});

describe('RLS: scheduled_classes seed Band row is intact after write probes', () => {
	it('bypass client still sees the seeded Band class', async () => {
		const rows = unwrap(await dbNoRLS.from('scheduled_classes').select('id').eq('id', SCHEDULED_CLASSES.BAND_ID));
		expect(rows).toEqual([{ id: SCHEDULED_CLASSES.BAND_ID }]);
	});
});
