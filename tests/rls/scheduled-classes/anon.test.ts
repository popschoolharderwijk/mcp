import { afterAll, beforeAll, describe, it } from 'bun:test';
import { formatDateToDb } from '../../../src/lib/date/date-format';
import { createClientAnon } from '../../db';
import { expectInsufficientPrivilege, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures, scheduledClassInsertFromSlot } from '../fixtures';
import { SCHEDULED_CLASSES } from '../seed-data-constants';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const ANON_CLASS = scheduledClassInsertFromSlot({
	teacherUserId: fixtures.requireTeacherId(TestUsers.TEACHER_EVE),
	lessonTypeName: 'Band',
	offeringName: 'Spelen in een band',
	durationMinutes: 60,
	frequency: 'biweekly',
	dayOfWeek: 4,
	startTime: '14:00',
	startDate: formatDateToDb(new Date(2030, 0, 10)),
});

describe('RLS: scheduled_classes anon', () => {
	it('anon select on scheduled_classes is privilege-denied', async () => {
		const db = createClientAnon();
		expectInsufficientPrivilege(unwrapError(await db.from('scheduled_classes').select('id')));
	});

	it('anon insert on scheduled_classes is privilege-denied', async () => {
		const db = createClientAnon();
		expectInsufficientPrivilege(unwrapError(await db.from('scheduled_classes').insert(ANON_CLASS).select()));
	});

	it('anon update on scheduled_classes is privilege-denied', async () => {
		const db = createClientAnon();
		expectInsufficientPrivilege(
			unwrapError(
				await db
					.from('scheduled_classes')
					.update({ start_time: '15:00' })
					.eq('id', SCHEDULED_CLASSES.BAND_ID)
					.select(),
			),
		);
	});

	it('anon delete on scheduled_classes is privilege-denied', async () => {
		const db = createClientAnon();
		expectInsufficientPrivilege(
			unwrapError(await db.from('scheduled_classes').delete().eq('id', SCHEDULED_CLASSES.BAND_ID).select()),
		);
	});
});
