import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { deleteTempScheduledClass, fixtures, insertTempClassAndAgreement } from '../fixtures';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_009);
const otherStudentUserId = fixtures.requireUserId(TestUsers.STUDENT_010);
const teacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
const randomAgreementId = '00000000-0000-4000-8000-000000000099';

async function insertCancellableAgreement(studentId: string = studentUserId): Promise<{
	agreementId: string;
	classId: string;
}> {
	const created = await insertTempClassAndAgreement({
		studentUserId: studentId,
		slot: {
			teacherUserId,
			lessonTypeName: 'Gitaar',
			lessonFormName: 'Privé',
			durationMinutes: 30,
			frequency: 'weekly',
			dayOfWeek: 4,
			startTime: '20:00',
			startDate: '2032-09-02',
		},
		startDate: '2032-09-02',
	});
	return { agreementId: created.agreementId, classId: created.classId };
}

async function deleteAgreementFixture(fixture: { agreementId: string; classId: string }): Promise<void> {
	await deleteTempScheduledClass(fixture.classId);
}

describe('RPC: cancel_lesson_agreement authorization', () => {
	it('lets the agreement student cancel a temporary agreement', async () => {
		const fixture = await insertCancellableAgreement();
		const db = await createClientAs(TestUsers.STUDENT_009);
		const rows = unwrap(await db.rpc('cancel_lesson_agreement', { p_agreement_id: fixture.agreementId }));
		expect(rows).toHaveLength(1);
		expect(typeof rows[0]?.cancellation_effective_date).toBe('string');
		await deleteAgreementFixture(fixture);
	});

	it('rejects the teacher on the same temporary agreement without leaking success', async () => {
		const fixture = await insertCancellableAgreement();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const error = unwrapError(await db.rpc('cancel_lesson_agreement', { p_agreement_id: fixture.agreementId }));
		expect(error.message).toContain('insufficient_privileges');
		await deleteAgreementFixture(fixture);
	});

	it('rejects another student with the same privilege error as a missing id', async () => {
		const fixture = await insertCancellableAgreement();
		const otherStudent = await createClientAs(TestUsers.STUDENT_010);
		const foreign = unwrapError(
			await otherStudent.rpc('cancel_lesson_agreement', { p_agreement_id: fixture.agreementId }),
		);
		expect(foreign.message).toContain('insufficient_privileges');

		const missing = unwrapError(
			await otherStudent.rpc('cancel_lesson_agreement', { p_agreement_id: randomAgreementId }),
		);
		expect(missing.message).toContain('insufficient_privileges');
		await deleteAgreementFixture(fixture);
	});

	it('lets privileged staff cancel a temporary agreement', async () => {
		const fixture = await insertCancellableAgreement(otherStudentUserId);
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const rows = unwrap(await db.rpc('cancel_lesson_agreement', { p_agreement_id: fixture.agreementId }));
		expect(rows).toHaveLength(1);
		expect(typeof rows[0]?.cancellation_effective_date).toBe('string');
		await deleteAgreementFixture(fixture);
	});
});
