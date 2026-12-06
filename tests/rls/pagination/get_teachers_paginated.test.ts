import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TEACHER_VIEWED_BY_STUDENT, TEACHERS } from '../seed-data-constants';
import { createTempTrialKit } from '../temp-trial';
import { TestUsers } from '../test-users';

const { insertTempTrial, cancelTempTrial, cleanupTempTrials } = createTempTrialKit();
const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const jackId = () => fixtures.requireUserId(TestUsers.TEACHER_JACK);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaarles');

async function insertTempTrialForJack(): Promise<string> {
	return insertTempTrial({
		studentUserId: student001Id(),
		teacherUserId: jackId(),
		lessonTypeId: gitaarId(),
		emailPrefix: 'temp-teachers-paginated',
		scheduled_date: '2031-02-20',
		scheduled_start_time: '15:00:00',
	});
}

interface PaginatedTeachersResponse {
	data: Array<{
		id: string;
		user_id: string;
		is_active: boolean;
		profile: {
			email: string;
			first_name: string | null;
			last_name: string | null;
		};
	}>;
	total_count: number;
	limit: number;
	offset: number;
}

/**
 * Access tests for get_teachers_paginated (SECURITY DEFINER).
 *
 * RLS on teachers does not apply inside the function; access is gated in the
 * query body to match teachers_select (is_privileged / own row / student via
 * lesson_agreement or active trial).
 *
 * Expected behavior:
 * - TEACHERS: Can see only their own teacher record
 * - STAFF/ADMIN/SITE_ADMIN: Can see all teachers (including profile.email)
 * - STUDENTS: Can see only teachers they have a lesson_agreement or active trial with (all profile fields)
 * - OTHER USERS: Cannot see any teachers
 */
describe('RLS: get_teachers_paginated', () => {
	let initialState: DatabaseState;
	const { setupState, verifyState } = setupDatabaseStateVerification();

	beforeAll(async () => {
		initialState = await setupState();
	});

	afterAll(async () => {
		await cleanupTempTrials();
		await verifyState(initialState);
	});

	it('site_admin sees all teachers', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(TEACHERS.TOTAL);
		expect(result.data.length).toBe(TEACHERS.TOTAL);
	});

	it('admin sees all teachers', async () => {
		const db = await createClientAs(TestUsers.ADMIN_ONE);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(TEACHERS.TOTAL);
	});

	it('staff sees all teachers', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(TEACHERS.TOTAL);
	});

	it('teacher can see only their own record', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const aliceUserId = fixtures.requireUserId(TestUsers.TEACHER_ALICE);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(1);
		expect(result.data).toHaveLength(1);
		expect(result.data[0]?.user_id).toBe(aliceUserId);
	});

	it('teacher cannot see other teachers', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const bobUserId = fixtures.requireUserId(TestUsers.TEACHER_BOB);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(1);
		// Should not contain Teacher Bob
		const bobInResults = result.data.some((t) => t.user_id === bobUserId);
		expect(bobInResults).toBe(false);
	});

	it('student sees only their own teachers (no others)', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(TEACHER_VIEWED_BY_STUDENT.STUDENT_001);
		expect(result.data.length).toBe(TEACHER_VIEWED_BY_STUDENT.STUDENT_001);
	});

	it('user without role cannot see any teachers', async () => {
		const db = await createClientAs(TestUsers.USER_001);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(0);
		expect(result.data).toHaveLength(0);
	});

	it('pagination works correctly', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		// Get first page
		const page1 = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 5,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(page1.data.length).toBe(5);
		expect(page1.limit).toBe(5);
		expect(page1.offset).toBe(0);
		expect(page1.total_count).toBe(TEACHERS.TOTAL);

		// Get second page
		const page2 = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 5,
				p_offset: 5,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(page2.data.length).toBe(5);
		expect(page2.limit).toBe(5);
		expect(page2.offset).toBe(5);
		expect(page2.total_count).toBe(TEACHERS.TOTAL);

		// Total count should be the same
		expect(page1.total_count).toBe(page2.total_count);

		// No overlap between pages
		const page1Ids = new Set(page1.data.map((t) => t.id));
		const page2Ids = new Set(page2.data.map((t) => t.id));
		const intersection = [...page1Ids].filter((id) => page2Ids.has(id));
		expect(intersection).toHaveLength(0);
	});

	it('search filter works', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		// Search for teacher Alice - unique match in seed
		const searchData = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_search: 'teacher-alice',
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(searchData.total_count).toBe(1);
		expect(searchData.data).toHaveLength(1);
		expect(searchData.data[0]?.profile.email).toBe(TestUsers.TEACHER_ALICE);
	});

	it('status filter works', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const activeData = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_status: 'active',
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(activeData.total_count).toBe(TEACHERS.ACTIVE);
		activeData.data.forEach((teacher) => {
			expect(teacher.is_active).toBe(true);
		});

		const inactiveData = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_status: 'inactive',
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(inactiveData.total_count).toBe(TEACHERS.INACTIVE);
		inactiveData.data.forEach((teacher) => {
			expect(teacher.is_active).toBe(false);
		});
	});

	it('returns teachers sorted by display name ascending', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_sort_column: 'name',
				p_sort_direction: 'asc',
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data.map((t) => t.profile.first_name)).toEqual([...TEACHERS.SORTED_FIRST_NAMES_ASC]);
	});

	it('returns teachers sorted by display name descending', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const result = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_sort_column: 'name',
				p_sort_direction: 'desc',
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(result.data.map((t) => t.profile.first_name)).toEqual([...TEACHERS.SORTED_FIRST_NAMES_ASC].reverse());
	});

	it('student with an active trial sees that teacher and loses access after cancel', async () => {
		const trialId = await insertTempTrialForJack();
		const db = await createClientAs(TestUsers.STUDENT_001);

		const withTrial = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(withTrial.total_count).toBe(TEACHER_VIEWED_BY_STUDENT.STUDENT_001 + 1);
		expect(withTrial.data.some((row) => row.user_id === jackId())).toBe(true);

		await cancelTempTrial(trialId, '2031-02-21T10:00:00.000Z');
		const afterCancel = unwrap(
			await db.rpc('get_teachers_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedTeachersResponse;
		expect(afterCancel.total_count).toBe(TEACHER_VIEWED_BY_STUDENT.STUDENT_001);
		expect(afterCancel.data.some((row) => row.user_id === jackId())).toBe(false);
		await cleanupTempTrials();
	});
});
