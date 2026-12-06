import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import type { Tables } from '../../../src/integrations/supabase/types';
import { createClientAs } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TEACHER_LINKED_STUDENTS } from '../seed-data-constants';
import { createTempTrialKit } from '../temp-trial';
import { TestUsers } from '../test-users';

const { allProfiles } = fixtures;

type ViewProfileRow = Tables<'view_profiles_with_display_name'>;
type ViewProfileDisplayNameRow = Pick<ViewProfileRow, 'display_name' | 'first_name' | 'last_name'>;

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();
const { insertTempTrial, cancelTempTrial, cleanupTempTrials } = createTempTrialKit();

const student001Id = () => fixtures.requireUserId(TestUsers.STUDENT_001);
const aliceId = () => fixtures.requireUserId(TestUsers.TEACHER_ALICE);
const gitaarId = () => fixtures.requireLessonTypeId('Gitaarles');

async function insertAliceStudent001Trial(): Promise<string> {
	return insertTempTrial({
		studentUserId: student001Id(),
		teacherUserId: aliceId(),
		lessonTypeId: gitaarId(),
		emailPrefix: 'temp-view-profile',
		scheduled_date: '2031-02-14',
		scheduled_start_time: '12:00:00',
	});
}

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await cleanupTempTrials();
	await verifyState(initialState);
});

/**
 * RLS tests for view_profiles_with_display_name
 *
 * This view uses security_invoker = on, meaning it respects the RLS policies
 * of the underlying profiles table. Users should see the same rows through
 * the view as they would querying the profiles table directly.
 *
 * This test file verifies that:
 * 1. The view respects RLS (doesn't bypass security)
 * 2. Users see the same data through the view as through the base table
 * 3. The display_name field is correctly calculated
 */
describe('RLS: view_profiles_with_display_name SELECT', () => {
	describe('view respects RLS like base profiles table', () => {
		it('site_admin sees all profiles via view', async () => {
			const db = await createClientAs(TestUsers.SITE_ADMIN);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			expect(data).toHaveLength(allProfiles.length);
		});

		it('admin sees all profiles via view', async () => {
			const db = await createClientAs(TestUsers.ADMIN_ONE);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			expect(data).toHaveLength(allProfiles.length);
		});

		it('staff sees all profiles via view', async () => {
			const db = await createClientAs(TestUsers.STAFF_ONE);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			expect(data).toHaveLength(allProfiles.length);
		});

		it('teacher sees own profile and profiles of their students via view', async () => {
			const db = await createClientAs(TestUsers.TEACHER_ALICE);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			// Own + agreement students + trial-only student-061
			expect(data).toHaveLength(TEACHER_LINKED_STUDENTS.TEACHER_ALICE + 1);
			expect(data.some((p) => p.email === TestUsers.TEACHER_ALICE)).toBe(true);
			expect(data.some((p) => p.email === TestUsers.STUDENT_061)).toBe(true);
		});

		it('student sees only own profile via view (teachers via assigned_teacher_display)', async () => {
			const db = await createClientAs(TestUsers.STUDENT_001);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			expect(data).toHaveLength(1);
			expect(data[0]?.email).toBe(TestUsers.STUDENT_001);
			expect(data.some((p) => p.email === TestUsers.TEACHER_EVE)).toBe(false);
		});

		it('user without role sees only own profile via view', async () => {
			const db = await createClientAs(TestUsers.USER_001);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			expect(data).toHaveLength(1);

			const [profile] = data;
			expect(profile?.email).toBe(TestUsers.USER_001);
		});

		it('teacher with only an active trial sees the student profile via view', async () => {
			const trialId = await insertAliceStudent001Trial();
			const expected = fixtures.requireProfile(TestUsers.STUDENT_001);
			const db = await createClientAs(TestUsers.TEACHER_ALICE);

			const profile = unwrapSingleRow(
				await db
					.from('view_profiles_with_display_name')
					.select('user_id, email, phone_number, first_name, last_name')
					.eq('user_id', student001Id())
					.single(),
			);
			expect(profile.email).toBe(expected.email);
			expect(profile.phone_number).toBe(expected.phone_number);
			expect(profile.first_name).toBe(expected.first_name);
			expect(profile.last_name).toBe(expected.last_name);

			await cancelTempTrial(trialId, '2031-02-15T10:00:00.000Z');
			const afterCancel = unwrap(
				await db.from('view_profiles_with_display_name').select('user_id').eq('user_id', student001Id()),
			);
			expect(afterCancel).toHaveLength(0);
			await cleanupTempTrials();
		});
	});

	describe('view returns same rows as base table for same user', () => {
		it('teacher: view and table return identical user_ids', async () => {
			const db = await createClientAs(TestUsers.TEACHER_BOB);

			const viewData = unwrap(await db.from('view_profiles_with_display_name').select('user_id'));
			const tableData = unwrap(await db.from('profiles').select('user_id'));

			const viewUserIds = new Set(viewData.map((r) => r.user_id));
			const tableUserIds = new Set(tableData.map((r) => r.user_id));

			expect(viewUserIds).toEqual(tableUserIds);
		});

		it('student: view and table return identical user_ids', async () => {
			const db = await createClientAs(TestUsers.STUDENT_009);

			const viewData = unwrap(await db.from('view_profiles_with_display_name').select('user_id'));
			const tableData = unwrap(await db.from('profiles').select('user_id'));

			const viewUserIds = new Set(viewData.map((r) => r.user_id));
			const tableUserIds = new Set(tableData.map((r) => r.user_id));

			expect(viewUserIds).toEqual(tableUserIds);
		});

		it('staff: view and table return identical user_ids', async () => {
			const db = await createClientAs(TestUsers.STAFF_ONE);

			const viewData = unwrap(await db.from('view_profiles_with_display_name').select('user_id'));
			const tableData = unwrap(await db.from('profiles').select('user_id'));

			const viewUserIds = new Set(viewData.map((r) => r.user_id));
			const tableUserIds = new Set(tableData.map((r) => r.user_id));

			expect(viewUserIds).toEqual(tableUserIds);
		});
	});

	describe('user cannot access other profiles via view', () => {
		it('student cannot see other user profiles via view', async () => {
			const db = await createClientAs(TestUsers.STUDENT_001);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			const emails = data.map((p) => p.email);
			// Should only see own email
			expect(emails).toContain(TestUsers.STUDENT_001);
			// Should NOT see other users
			expect(emails).not.toContain(TestUsers.STUDENT_002);
			expect(emails).not.toContain(TestUsers.TEACHER_ALICE);
			expect(emails).not.toContain(TestUsers.ADMIN_ONE);
		});

		it('teacher cannot see other user profiles via view', async () => {
			const db = await createClientAs(TestUsers.TEACHER_ALICE);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			const emails = data.map((p) => p.email);
			// Should only see own email
			expect(emails).toContain(TestUsers.TEACHER_ALICE);
			// Should NOT see other users
			expect(emails).not.toContain(TestUsers.TEACHER_BOB);
			expect(emails).not.toContain(TestUsers.STUDENT_001);
			expect(emails).not.toContain(TestUsers.ADMIN_ONE);
		});

		it('user without role cannot see other user profiles via view', async () => {
			const db = await createClientAs(TestUsers.USER_001);

			const data = unwrap(await db.from('view_profiles_with_display_name').select('*'));

			const emails = data.map((p) => p.email);
			// Should only see own email
			expect(emails).toContain(TestUsers.USER_001);
			// Should NOT see other users
			expect(emails).not.toContain(TestUsers.USER_002);
			expect(emails).not.toContain(TestUsers.STUDENT_001);
		});
	});

	describe('display_name field is correctly calculated', () => {
		it('display_name shows full name when first and last name are present', async () => {
			const db = await createClientAs(TestUsers.TEACHER_ALICE);
			const aliceProfile = fixtures.requireProfile(TestUsers.TEACHER_ALICE);

			const data = unwrapSingleRow<ViewProfileDisplayNameRow>(
				await db
					.from('view_profiles_with_display_name')
					.select('display_name, first_name, last_name')
					.eq('email', TestUsers.TEACHER_ALICE)
					.single(),
			);

			// display_name should be "first_name last_name"
			const expectedDisplayName = `${aliceProfile.first_name} ${aliceProfile.last_name}`;
			expect(data.display_name).toBe(expectedDisplayName);
		});

		it('view includes expected fields', async () => {
			const db = await createClientAs(TestUsers.STUDENT_001);

			const data = unwrapSingleRow<ViewProfileRow>(
				await db
					.from('view_profiles_with_display_name')
					.select('*')
					.eq('email', TestUsers.STUDENT_001)
					.single(),
			);

			// Verify all expected fields are present
			expect(data).toHaveProperty('user_id');
			expect(data).toHaveProperty('email');
			expect(data).toHaveProperty('first_name');
			expect(data).toHaveProperty('last_name');
			expect(data).toHaveProperty('phone_number');
			expect(data).toHaveProperty('avatar_url');
			expect(data).toHaveProperty('created_at');
			expect(data).toHaveProperty('display_name');
		});
	});
});
