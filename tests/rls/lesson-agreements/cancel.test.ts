import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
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
const lessonTypeId = fixtures.requireLessonTypeId('Gitaarles');
const randomAgreementId = '00000000-0000-4000-8000-000000000099';

async function insertCancellableAgreement(studentId: string = studentUserId): Promise<string> {
	const [created] = unwrap(
		await createClientBypassRLS()
			.from('lesson_agreements')
			.insert({
				student_user_id: studentId,
				teacher_user_id: teacherUserId,
				lesson_type_id: lessonTypeId,
				day_of_week: 4,
				start_time: '18:00',
				start_date: '2026-09-01',
				end_date: null,
				is_active: true,
				duration_minutes: 30,
				frequency: 'weekly',
				price_per_lesson: 30,
			})
			.select('id'),
	);
	return created.id;
}

async function deleteAgreement(id: string): Promise<void> {
	unwrap(await createClientBypassRLS().from('lesson_agreements').delete().eq('id', id).select());
}

describe('RPC: cancel_lesson_agreement authorization', () => {
	it('lets the agreement student cancel a temporary agreement', async () => {
		const agreementId = await insertCancellableAgreement();
		const db = await createClientAs(TestUsers.STUDENT_009);
		const rows = unwrap(await db.rpc('cancel_lesson_agreement', { p_agreement_id: agreementId }));
		expect(rows).toHaveLength(1);
		expect(typeof rows[0]?.cancellation_effective_date).toBe('string');
		await deleteAgreement(agreementId);
	});

	it('rejects the teacher on the same temporary agreement without leaking success', async () => {
		const agreementId = await insertCancellableAgreement();
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const error = unwrapError(await db.rpc('cancel_lesson_agreement', { p_agreement_id: agreementId }));
		expect(error.message).toContain('insufficient_privileges');
		await deleteAgreement(agreementId);
	});

	it('rejects another student with the same privilege error as a missing id', async () => {
		const agreementId = await insertCancellableAgreement();
		const otherStudent = await createClientAs(TestUsers.STUDENT_010);
		const foreign = unwrapError(await otherStudent.rpc('cancel_lesson_agreement', { p_agreement_id: agreementId }));
		expect(foreign.message).toContain('insufficient_privileges');

		const missing = unwrapError(
			await otherStudent.rpc('cancel_lesson_agreement', { p_agreement_id: randomAgreementId }),
		);
		expect(missing.message).toContain('insufficient_privileges');
		await deleteAgreement(agreementId);
	});

	it('lets privileged staff cancel a temporary agreement', async () => {
		const agreementId = await insertCancellableAgreement(otherStudentUserId);
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const rows = unwrap(await db.rpc('cancel_lesson_agreement', { p_agreement_id: agreementId }));
		expect(rows).toHaveLength(1);
		expect(typeof rows[0]?.cancellation_effective_date).toBe('string');
		await deleteAgreement(agreementId);
	});
});
