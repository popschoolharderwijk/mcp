import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import {
	agreementInsertFromClass,
	deleteTempScheduledClass,
	fixtures,
	insertTempScheduledClass,
	type TempClassSlot,
} from '../fixtures';
import { TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const dbNoRLS = createClientBypassRLS();

// User IDs for testing
// Use USER_002 (no student in seed) - distinct from USER_001 used in insert-update-delete RPC tests
const studentCUserId = fixtures.requireUserId(TestUsers.USER_002);
const teacherAliceUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);

function aliceGitaarSlot(dayOfWeek: number, startTime: string, startDate: string): TempClassSlot {
	return {
		teacherUserId: teacherAliceUserId,
		lessonTypeName: 'Gitaar',
		lessonFormName: 'Privé',
		durationMinutes: 30,
		frequency: 'weekly',
		dayOfWeek,
		startTime,
		startDate,
	};
}

async function cleanupStudentCClasses(classIds: string[]): Promise<void> {
	unwrap(await dbNoRLS.from('lesson_agreements').delete().eq('student_user_id', studentCUserId).select('id'));
	for (const classId of classIds) {
		await deleteTempScheduledClass(classId);
	}
}

/**
 * Automatic student management via lesson agreements:
 *
 * - Students are automatically created when a lesson agreement is inserted
 * - Students are automatically deleted when the last lesson agreement is deleted
 * - No one can manually insert or delete students
 */
describe('RLS: students automatic management via lesson agreements', () => {
	it('student is automatically created when lesson agreement is inserted and deleted when all agreements are removed', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);

		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(1, '21:00', '2032-04-05'));
		try {
			const newAgreement = agreementInsertFromClass(studentCUserId, scheduledClass, '2032-04-05', {
				is_active: true,
			});

			const [inserted] = unwrap(await db.from('lesson_agreements').insert(newAgreement).select());
			expect(inserted.student_user_id).toBe(studentCUserId);

			const studentsAfter = unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId));
			expect(studentsAfter).toHaveLength(1);
			expect(studentsAfter[0].user_id).toBe(studentCUserId);

			unwrap(await db.from('lesson_agreements').delete().eq('student_user_id', studentCUserId).select('id'));

			expect(
				unwrap(await dbNoRLS.from('lesson_agreements').select('*').eq('student_user_id', studentCUserId)),
			).toHaveLength(0);

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);
		} finally {
			await cleanupStudentCClasses([scheduledClass.id]);
		}
	});

	it('student is created with 2 agreements and remains when 1 is deleted, but is deleted when the 2nd is removed', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);

		const class1 = await insertTempScheduledClass(aliceGitaarSlot(3, '21:00', '2032-04-07'));
		const class2 = await insertTempScheduledClass(aliceGitaarSlot(4, '21:00', '2032-04-08'));
		try {
			const agreement1 = agreementInsertFromClass(studentCUserId, class1, '2032-04-07', { is_active: true });
			const [inserted1] = unwrap(await db.from('lesson_agreements').insert(agreement1).select());

			const studentsAfterFirst = unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId));
			expect(studentsAfterFirst).toHaveLength(1);
			expect(studentsAfterFirst[0].user_id).toBe(studentCUserId);

			const agreement2 = agreementInsertFromClass(studentCUserId, class2, '2032-04-08', { is_active: true });
			const [inserted2] = unwrap(await db.from('lesson_agreements').insert(agreement2).select());

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(1);

			expect(
				unwrap(await dbNoRLS.from('lesson_agreements').select('*').eq('student_user_id', studentCUserId)),
			).toHaveLength(2);

			unwrap(await db.from('lesson_agreements').delete().eq('id', inserted1.id).select('id'));

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(1);

			expect(
				unwrap(await dbNoRLS.from('lesson_agreements').select('*').eq('student_user_id', studentCUserId)),
			).toHaveLength(1);

			unwrap(await db.from('lesson_agreements').delete().eq('id', inserted2.id).select('id'));

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);

			expect(
				unwrap(await dbNoRLS.from('lesson_agreements').select('*').eq('student_user_id', studentCUserId)),
			).toHaveLength(0);
		} finally {
			await cleanupStudentCClasses([class1.id, class2.id]);
		}
	});

	it('expired agreements still count - student remains even if all agreements are expired', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(5, '14:00', '2020-01-01'));
		try {
			const expiredAgreement = agreementInsertFromClass(studentCUserId, scheduledClass, '2020-01-01', {
				end_date: '2020-12-31',
				is_active: false,
			});

			unwrap(await db.from('lesson_agreements').insert(expiredAgreement).select());

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(1);

			unwrap(await db.from('lesson_agreements').delete().eq('student_user_id', studentCUserId).select('id'));

			expect(
				unwrap(await dbNoRLS.from('lesson_agreements').select('*').eq('student_user_id', studentCUserId)),
			).toHaveLength(0);

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);
		} finally {
			await cleanupStudentCClasses([scheduledClass.id]);
		}
	});

	it('multiple agreements deleted in one operation removes student automatically', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const class1 = await insertTempScheduledClass(aliceGitaarSlot(1, '21:30', '2032-04-05'));
		const class2 = await insertTempScheduledClass(aliceGitaarSlot(2, '21:30', '2032-04-06'));
		try {
			unwrap(
				await db
					.from('lesson_agreements')
					.insert(agreementInsertFromClass(studentCUserId, class1, '2032-04-05', { is_active: true }))
					.select(),
			);
			unwrap(
				await db
					.from('lesson_agreements')
					.insert(agreementInsertFromClass(studentCUserId, class2, '2032-04-06', { is_active: true }))
					.select(),
			);

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(1);

			unwrap(await db.from('lesson_agreements').delete().eq('student_user_id', studentCUserId).select('id'));

			expect(
				unwrap(await dbNoRLS.from('lesson_agreements').select('*').eq('student_user_id', studentCUserId)),
			).toHaveLength(0);

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);
		} finally {
			await cleanupStudentCClasses([class1.id, class2.id]);
		}
	});

	it('student is not auto-deleted when a stripe customer remains after agreements are removed', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);
		const stripeCustomerId = `cus_test_guard_${crypto.randomUUID().replace(/-/g, '')}`;

		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(2, '21:15', '2032-04-06'));
		try {
			unwrap(
				await db
					.from('lesson_agreements')
					.insert(agreementInsertFromClass(studentCUserId, scheduledClass, '2032-04-06', { is_active: true }))
					.select(),
			);

			unwrap(
				await dbNoRLS.from('stripe_customers').insert({
					user_id: studentCUserId,
					stripe_customer_id: stripeCustomerId,
				}),
			);

			unwrap(await db.from('lesson_agreements').delete().eq('student_user_id', studentCUserId).select('id'));

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(1);

			unwrap(await dbNoRLS.from('stripe_customers').delete().eq('user_id', studentCUserId).select('user_id'));

			unwrap(await dbNoRLS.rpc('cleanup_student_if_no_agreements', { _user_id: studentCUserId }));

			expect(unwrap(await dbNoRLS.from('students').select('*').eq('user_id', studentCUserId))).toHaveLength(0);
		} finally {
			await cleanupStudentCClasses([scheduledClass.id]);
		}
	});
});
