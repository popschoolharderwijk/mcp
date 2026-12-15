import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientBypassRLS } from '../../db';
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
const teacherUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);
const lessonTypeId = fixtures.requireLessonTypeId('Gitaarles');

describe('RLS: lesson_agreements commitment trigger', () => {
	it('rejects end_date before commitment_end and allows null end_date', async () => {
		const db = createClientBypassRLS();
		const base = {
			student_user_id: studentUserId,
			teacher_user_id: teacherUserId,
			lesson_type_id: lessonTypeId,
			day_of_week: 4,
			start_time: '18:00',
			start_date: '2026-09-01',
			is_active: true,
			duration_minutes: 30,
			frequency: 'weekly' as const,
			price_per_lesson: 30,
		};

		unwrapError(
			await db
				.from('lesson_agreements')
				.insert({ ...base, end_date: '2026-10-01' })
				.select(),
		);

		const [created] = unwrap(
			await db
				.from('lesson_agreements')
				.insert({ ...base, end_date: null })
				.select('id, commitment_end, end_date'),
		);
		expect(created.commitment_end).toBe('2027-02-28');
		expect(created.end_date).toBeNull();

		unwrap(await db.from('lesson_agreements').delete().eq('id', created.id).select());
	});
});
