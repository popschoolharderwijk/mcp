import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap, unwrapError, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import {
	agreementInsertFromClass,
	deleteTempScheduledClass,
	fixtures,
	insertTempScheduledClass,
	type TempClassSlot,
} from '../fixtures';
import { type TestUser, TestUsers } from '../test-users';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

// Use student-009 who has agreement with teacher-alice
const studentAUserId = fixtures.requireUserId(TestUsers.STUDENT_009);
const teacherAliceUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
const testAgreementId = fixtures.requireAgreementId(TestUsers.STUDENT_009, TestUsers.TEACHER_ALICE);
const FUTURE_START = '2032-03-04';
const FUTURE_FRIDAY = '2032-03-05';
const FUTURE_MONDAY = '2032-03-01';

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

/**
 * Lesson agreements INSERT/UPDATE/DELETE permissions:
 *
 * STAFF/ADMIN/SITE_ADMIN:
 * - Can insert lesson agreements
 * - Can update lesson agreements
 * - Can delete lesson agreements
 *
 * STUDENTS and TEACHERS:
 * - Cannot insert, update, or delete lesson agreements (even their own)
 */
describe('RLS: lesson_agreements INSERT - blocked for students and teachers', () => {
	it('student cannot insert lesson agreement', async () => {
		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(4, '19:00', FUTURE_START));
		try {
			const db = await createClientAs(TestUsers.STUDENT_001);
			unwrapError(
				await db
					.from('lesson_agreements')
					.insert(agreementInsertFromClass(studentAUserId, scheduledClass, FUTURE_START, { is_active: true }))
					.select(),
			);
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	});

	it('teacher cannot insert lesson agreement', async () => {
		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(4, '19:00', FUTURE_START));
		try {
			const db = await createClientAs(TestUsers.TEACHER_ALICE);
			unwrapError(
				await db
					.from('lesson_agreements')
					.insert(agreementInsertFromClass(studentAUserId, scheduledClass, FUTURE_START, { is_active: true }))
					.select(),
			);
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	});
});

describe('RLS: lesson_agreements INSERT - staff permissions', () => {
	async function insert(user: TestUser) {
		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(4, '19:00', FUTURE_START));
		try {
			const db = await createClientAs(user);
			const payload = agreementInsertFromClass(studentAUserId, scheduledClass, FUTURE_START, { is_active: true });
			const [data] = unwrap(await db.from('lesson_agreements').insert(payload).select());

			expect(data.student_user_id).toBe(payload.student_user_id);
			expect(data.scheduled_class_id).toBe(payload.scheduled_class_id);

			unwrap(await db.from('lesson_agreements').delete().eq('id', data.id).select());
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	}

	it('staff can insert lesson agreement', async () => {
		await insert(TestUsers.STAFF_ONE);
	});

	it('admin can insert lesson agreement', async () => {
		await insert(TestUsers.ADMIN_ONE);
	});

	it('site_admin can insert lesson agreement', async () => {
		await insert(TestUsers.SITE_ADMIN);
	});
});

describe('RLS: lesson_agreements UPDATE - blocked for students and teachers', () => {
	it('student cannot update lesson agreement', async () => {
		const db = await createClientAs(TestUsers.STUDENT_009);

		const data = unwrap(
			await db.from('lesson_agreements').update({ notes: 'Hacked notes' }).eq('id', testAgreementId).select(),
		);

		expect(data).toHaveLength(0);
	});

	it('teacher cannot update lesson agreement', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const data = unwrap(
			await db.from('lesson_agreements').update({ notes: 'Hacked notes' }).eq('id', testAgreementId).select(),
		);

		expect(data).toHaveLength(0);
	});
});

describe('RLS: lesson_agreements UPDATE - staff permissions', () => {
	async function update(user: TestUser) {
		const db = await createClientAs(user);

		const agreement = unwrapSingleRow(await db.from('lesson_agreements').select('*').limit(1).single());

		const newNotes = `Updated by ${user}`;
		const data = unwrap(
			await db.from('lesson_agreements').update({ notes: newNotes }).eq('id', agreement.id).select(),
		);

		expect(data).toHaveLength(1);
		expect(data[0].notes).toBe(newNotes);

		unwrap(await db.from('lesson_agreements').update({ notes: agreement.notes }).eq('id', agreement.id));
	}

	it('staff can update lesson agreement', async () => {
		await update(TestUsers.STAFF_ONE);
	});

	it('admin can update lesson agreement', async () => {
		await update(TestUsers.ADMIN_ONE);
	});

	it('site_admin can update lesson agreement', async () => {
		await update(TestUsers.SITE_ADMIN);
	});
});

describe('RLS: lesson_agreements DELETE - blocked for students and teachers', () => {
	it('student cannot delete lesson agreement', async () => {
		const db = await createClientAs(TestUsers.STUDENT_009);

		const data = unwrap(await db.from('lesson_agreements').delete().eq('id', testAgreementId).select());

		expect(data).toHaveLength(0);
	});

	it('teacher cannot delete lesson agreement', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const data = unwrap(await db.from('lesson_agreements').delete().eq('id', testAgreementId).select());

		expect(data).toHaveLength(0);
	});
});

describe('RLS: lesson_agreements DELETE - staff permissions', () => {
	async function remove(user: TestUser) {
		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(5, '19:00', FUTURE_FRIDAY));
		try {
			const db = await createClientAs(user);
			const payload = agreementInsertFromClass(studentAUserId, scheduledClass, FUTURE_FRIDAY, {
				is_active: true,
			});
			const inserted = unwrapSingleRow(await db.from('lesson_agreements').insert(payload).select().single());

			const data = unwrap(await db.from('lesson_agreements').delete().eq('id', inserted.id).select());

			expect(data).toHaveLength(1);
			expect(data[0].id).toBe(inserted.id);
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	}

	it('staff can delete lesson agreement', async () => {
		await remove(TestUsers.STAFF_ONE);
	});

	it('admin can delete lesson agreement', async () => {
		await remove(TestUsers.ADMIN_ONE);
	});

	it('site_admin can delete lesson agreement', async () => {
		await remove(TestUsers.SITE_ADMIN);
	});
});

describe('RLS: lesson_agreements - teacher cannot be their own student', () => {
	const teacherAliceUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

	it('cannot insert lesson agreement where teacher is their own student', async () => {
		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(1, '19:00', FUTURE_MONDAY));
		try {
			const db = await createClientAs(TestUsers.ADMIN_ONE);
			const error = unwrapError(
				await db
					.from('lesson_agreements')
					.insert(
						agreementInsertFromClass(teacherAliceUserId, scheduledClass, FUTURE_MONDAY, {
							is_active: true,
						}),
					)
					.select(),
			);

			expect(error.message).toContain('A teacher cannot be their own student');
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	});

	it('cannot update lesson agreement to make teacher their own student', async () => {
		const scheduledClass = await insertTempScheduledClass(aliceGitaarSlot(1, '19:30', FUTURE_MONDAY));
		try {
			const db = await createClientAs(TestUsers.ADMIN_ONE);
			const inserted = unwrapSingleRow(
				await db
					.from('lesson_agreements')
					.insert(
						agreementInsertFromClass(studentAUserId, scheduledClass, FUTURE_MONDAY, { is_active: true }),
					)
					.select()
					.single(),
			);

			const error = unwrapError(
				await db
					.from('lesson_agreements')
					.update({ student_user_id: teacherAliceUserId })
					.eq('id', inserted.id)
					.select(),
			);

			expect(error.message).toContain('A teacher cannot be their own student');

			unwrap(await db.from('lesson_agreements').delete().eq('id', inserted.id).select('id'));
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	});
});
