import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { addDaysFromNow, formatDateToDb } from '../../../src/lib/date/date-format';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { deleteTempScheduledClass, fixtures, insertTempClassAndAgreement } from '../fixtures';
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
 * scheduled_classes SELECT: privileged, the class teacher, or a student seated on the class.
 * Seed: one Band class taught by Eve with students 001-008; remaining classes are 1-op-1.
 */

async function selectClassIds(user: TestUser) {
	const db = await createClientAs(user);
	return unwrap(await db.from('scheduled_classes').select('id').order('id')).map((row) => row.id);
}

describe('RLS: scheduled_classes SELECT - privileged', () => {
	it('site_admin sees every seeded class', async () => {
		expect(await selectClassIds(TestUsers.SITE_ADMIN)).toHaveLength(SCHEDULED_CLASSES.TOTAL);
	});

	it('admin sees every seeded class', async () => {
		expect(await selectClassIds(TestUsers.ADMIN_ONE)).toHaveLength(SCHEDULED_CLASSES.TOTAL);
	});

	it('staff sees every seeded class', async () => {
		expect(await selectClassIds(TestUsers.STAFF_ONE)).toHaveLength(SCHEDULED_CLASSES.TOTAL);
	});
});

describe('RLS: scheduled_classes SELECT - teacher', () => {
	it('class teacher sees only their own classes', async () => {
		const ids = await selectClassIds(TestUsers.TEACHER_EVE);
		expect(ids).toHaveLength(SCHEDULED_CLASSES.TEACHER_EVE);
		expect(ids).toContain(SCHEDULED_CLASSES.BAND_ID);
	});

	it('other teacher sees only their own classes', async () => {
		const ids = await selectClassIds(TestUsers.TEACHER_ALICE);
		expect(ids).toHaveLength(SCHEDULED_CLASSES.TEACHER_ALICE);
		expect(ids).not.toContain(SCHEDULED_CLASSES.BAND_ID);
	});
});

describe('RLS: scheduled_classes SELECT - student', () => {
	it('seated student sees the Band class', async () => {
		expect(await selectClassIds(TestUsers.STUDENT_001)).toEqual([SCHEDULED_CLASSES.BAND_ID]);
	});

	it('student with two 1-op-1 agreements sees those two classes', async () => {
		const ids = await selectClassIds(TestUsers.STUDENT_009);
		expect(ids).toHaveLength(SCHEDULED_CLASSES.STUDENT_009);
		expect(ids).not.toContain(SCHEDULED_CLASSES.BAND_ID);
	});

	it('user without role sees no classes', async () => {
		expect(await selectClassIds(TestUsers.USER_001)).toHaveLength(0);
	});

	it('student without an agreement on a class cannot see it', async () => {
		const studentDb = await createClientAs(TestUsers.STUDENT_009);
		const visible = unwrap(
			await studentDb.from('scheduled_classes').select('id').eq('id', SCHEDULED_CLASSES.BAND_ID),
		);
		expect(visible).toHaveLength(0);
	});

	it('student with an ended agreement can still select that class', async () => {
		const classStart = formatDateToDb(addDaysFromNow(-800));
		const agreementEnd = formatDateToDb(addDaysFromNow(-1));
		const created = await insertTempClassAndAgreement({
			studentUserId: fixtures.requireUserId(TestUsers.STUDENT_009),
			slot: {
				teacherUserId: fixtures.requireTeacherId(TestUsers.TEACHER_EVE),
				lessonTypeName: 'Band',
				offeringName: 'Spelen in een band',
				durationMinutes: 60,
				frequency: 'biweekly',
				dayOfWeek: 4,
				startTime: '14:00',
				startDate: classStart,
			},
			startDate: classStart,
			endDate: agreementEnd,
			isActive: false,
		});
		try {
			const dbNoRLS = createClientBypassRLS();
			const classRows = unwrap(
				await dbNoRLS.from('scheduled_classes').select('id, empty_class_policy').eq('id', created.classId),
			);
			expect(classRows).toEqual([{ id: created.classId, empty_class_policy: 'keep' }]);

			const agreementRows = unwrap(
				await dbNoRLS.from('lesson_agreements').select('id, end_date, is_active').eq('id', created.agreementId),
			);
			expect(agreementRows).toEqual([{ id: created.agreementId, end_date: agreementEnd, is_active: false }]);

			const studentDb = await createClientAs(TestUsers.STUDENT_009);
			const visible = unwrap(await studentDb.from('scheduled_classes').select('id').eq('id', created.classId));
			expect(visible).toEqual([{ id: created.classId }]);
			expect(await selectClassIds(TestUsers.STUDENT_009)).toHaveLength(SCHEDULED_CLASSES.STUDENT_009 + 1);

			const outsiderDb = await createClientAs(TestUsers.STUDENT_010);
			const hidden = unwrap(await outsiderDb.from('scheduled_classes').select('id').eq('id', created.classId));
			expect(hidden).toHaveLength(0);
		} finally {
			await deleteTempScheduledClass(created.classId);
		}
	});
});

describe('RLS: scheduled_classes SELECT - ground truth count', () => {
	it('bypass client sees SCHEDULED_CLASSES.TOTAL rows', async () => {
		const dbNoRLS = createClientBypassRLS();
		expect(unwrap(await dbNoRLS.from('scheduled_classes').select('id'))).toHaveLength(SCHEDULED_CLASSES.TOTAL);
		expect(fixtures.allScheduledClasses).toHaveLength(SCHEDULED_CLASSES.TOTAL);
	});
});
