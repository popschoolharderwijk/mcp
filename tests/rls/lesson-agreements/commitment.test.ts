import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientBypassRLS } from '../../db';
import { unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { agreementInsertFromClass, deleteTempScheduledClass, fixtures, insertTempScheduledClass } from '../fixtures';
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
const teacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);

describe('RLS: lesson_agreements commitment trigger', () => {
	it('rejects end_date before commitment_end and allows null end_date', async () => {
		const db = createClientBypassRLS();
		const scheduledClass = await insertTempScheduledClass({
			teacherUserId,
			lessonTypeName: 'Gitaar',
			lessonFormName: 'Privé',
			durationMinutes: 30,
			frequency: 'weekly',
			dayOfWeek: 4,
			startTime: '20:15',
			startDate: '2032-09-01',
		});
		try {
			const base = agreementInsertFromClass(studentUserId, scheduledClass, '2032-09-01', { is_active: true });

			unwrapError(
				await db
					.from('lesson_agreements')
					.insert({ ...base, end_date: '2032-10-01' })
					.select(),
			);

			const [created] = unwrap(
				await db
					.from('lesson_agreements')
					.insert({ ...base, end_date: null })
					.select('id, commitment_end, end_date'),
			);
			expect(created.commitment_end).toBe('2033-02-28');
			expect(created.end_date).toBeNull();

			unwrap(await db.from('lesson_agreements').delete().eq('id', created.id).select());
		} finally {
			await deleteTempScheduledClass(scheduledClass.id);
		}
	});
});
