import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { LESSON_AGREEMENTS, PAGINATION } from '../seed-data-constants';
import { TestUsers } from '../test-users';

const FAKE_SUBSCRIPTION_ID = 'sub_rls_test_agreements_paginated_status';

interface PaginatedAgreementsResponse {
	data: Array<{
		id: string;
		student_user_id: string;
		teacher_user_id: string;
		subscription_status: string | null;
	}>;
	total_count: number;
	limit: number;
	offset: number;
}

// Student 009 has agreement with Teacher Alice
// Student 010 has agreement with Teacher Alice
// Student 026 has agreement with Teacher Bob
const agreementStudent009TeacherAlice = fixtures.requireAgreementId(TestUsers.STUDENT_009, TestUsers.TEACHER_ALICE);
const agreementStudent010TeacherAlice = fixtures.requireAgreementId(TestUsers.STUDENT_010, TestUsers.TEACHER_ALICE);
const agreementStudent026TeacherBob = fixtures.requireAgreementId(TestUsers.STUDENT_026, TestUsers.TEACHER_BOB);

/**
 * Access tests for get_lesson_agreements_paginated (SECURITY DEFINER).
 *
 * RLS on lesson_agreements does not apply inside the function; access is gated
 * in the query body to match lesson_agreements_select (is_privileged / student
 * row / teacher via get_teacher_user_id).
 *
 * Expected behavior:
 * - STUDENTS: Can only see their own lesson agreements
 * - TEACHERS: Can only see lesson agreements where they are the teacher
 * - STAFF/ADMIN/SITE_ADMIN: Can see all lesson agreements
 */
describe('RLS: get_lesson_agreements_paginated', () => {
	let initialState: DatabaseState;
	const { setupState, verifyState } = setupDatabaseStateVerification();
	const dbNoRLS = createClientBypassRLS();

	beforeAll(async () => {
		initialState = await setupState();
		unwrapSingleRow(
			await dbNoRLS
				.from('subscriptions')
				.insert({
					lesson_agreement_id: agreementStudent009TeacherAlice,
					stripe_subscription_id: FAKE_SUBSCRIPTION_ID,
					stripe_customer_id: 'cus_rls_test_agreements_paginated',
					stripe_price_id: 'price_rls_test',
					status: 'active',
				})
				.select('id')
				.single(),
		);
	});

	afterAll(async () => {
		unwrap(
			await dbNoRLS
				.from('subscriptions')
				.delete()
				.eq('stripe_subscription_id', FAKE_SUBSCRIPTION_ID)
				.select('id'),
		);
		await verifyState(initialState);
	});

	it('site_admin sees all agreements', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 1000,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.TOTAL);
		const agreementIds = result.data.map((a) => a.id);
		expect(agreementIds).toContain(agreementStudent009TeacherAlice);
		expect(agreementIds).toContain(agreementStudent010TeacherAlice);
		expect(agreementIds).toContain(agreementStudent026TeacherBob);
		expect(Object.hasOwn(result.data[0] ?? {}, 'subscription_status')).toBe(true);
	});

	it('agreement teacher sees subscription_status without table SELECT on subscriptions', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		const row = result.data.find((agreement) => agreement.id === agreementStudent009TeacherAlice);
		expect(row?.subscription_status).toBe('active');
		expect(
			unwrap(await db.from('subscriptions').select('id').eq('stripe_subscription_id', FAKE_SUBSCRIPTION_ID)),
		).toHaveLength(0);
	});

	it('admin sees all agreements', async () => {
		const db = await createClientAs(TestUsers.ADMIN_ONE);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 1000,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.TOTAL);
	});

	it('staff sees all agreements', async () => {
		const db = await createClientAs(TestUsers.STAFF_ONE);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 1000,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.TOTAL);
	});

	it('student sees only their own agreements', async () => {
		const db = await createClientAs(TestUsers.STUDENT_009);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.STUDENT_009);
		const agreementIds = result.data.map((a) => a.id);
		expect(agreementIds).toContain(agreementStudent009TeacherAlice);
		// Should NOT see agreement for Student 010
		expect(agreementIds).not.toContain(agreementStudent010TeacherAlice);
	});

	it('student cannot see other students agreements', async () => {
		const db = await createClientAs(TestUsers.STUDENT_010);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.STUDENT_010);
		const agreementIds = result.data.map((a) => a.id);
		expect(agreementIds).toContain(agreementStudent010TeacherAlice);
		// Should NOT see agreements for Student 009
		expect(agreementIds).not.toContain(agreementStudent009TeacherAlice);
	});

	it('teacher sees only agreements where they are the teacher', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.TEACHER_ALICE);
		const agreementIds = result.data.map((a) => a.id);
		expect(agreementIds).toContain(agreementStudent009TeacherAlice);
		expect(agreementIds).toContain(agreementStudent010TeacherAlice);
		// Should NOT see agreement where Teacher Bob is the teacher
		expect(agreementIds).not.toContain(agreementStudent026TeacherBob);
	});

	it('teacher cannot see agreements where they are not the teacher', async () => {
		const db = await createClientAs(TestUsers.TEACHER_BOB);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(result.data).toBeInstanceOf(Array);
		expect(result.total_count).toBe(LESSON_AGREEMENTS.TEACHER_BOB);
		const agreementIds = result.data.map((a) => a.id);
		expect(agreementIds).toContain(agreementStudent026TeacherBob);
		// Should NOT see agreements where Teacher Alice is the teacher
		expect(agreementIds).not.toContain(agreementStudent009TeacherAlice);
		expect(agreementIds).not.toContain(agreementStudent010TeacherAlice);
	});

	it('pagination works correctly', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		// Get first page
		const page1 = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: PAGINATION.PAGE_SIZE,
				p_offset: 0,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(page1.data).toHaveLength(PAGINATION.PAGE_SIZE);
		expect(page1.limit).toBe(PAGINATION.PAGE_SIZE);
		expect(page1.offset).toBe(0);

		// Get second page
		const page2 = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: PAGINATION.PAGE_SIZE,
				p_offset: PAGINATION.PAGE_SIZE,
			}),
		) as unknown as PaginatedAgreementsResponse;
		expect(page2.data).toHaveLength(PAGINATION.PAGE_SIZE);
		expect(page2.limit).toBe(PAGINATION.PAGE_SIZE);
		expect(page2.offset).toBe(PAGINATION.PAGE_SIZE);

		// Total count should be the same
		expect(page1.total_count).toBe(page2.total_count);

		// No overlap between pages
		const page1Ids = new Set(page1.data.map((a) => a.id));
		const page2Ids = new Set(page2.data.map((a) => a.id));
		const intersection = [...page1Ids].filter((id) => page2Ids.has(id));
		expect(intersection).toHaveLength(0);
	});

	it('teacher filter works', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const teacherAliceUserId = fixtures.requireTeacherId(TestUsers.TEACHER_ALICE);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_teacher_user_id: teacherAliceUserId,
			}),
		) as unknown as PaginatedAgreementsResponse;
		// All returned agreements should have Teacher Alice as teacher
		result.data.forEach((agreement) => {
			expect(agreement.teacher_user_id).toBe(teacherAliceUserId);
		});
	});

	it('student filter works', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const student009UserId = fixtures.requireUserId(TestUsers.STUDENT_009);

		const result = unwrap(
			await db.rpc('get_lesson_agreements_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_student_user_id: student009UserId,
			}),
		) as unknown as PaginatedAgreementsResponse;
		// All returned agreements should be for Student 009
		result.data.forEach((agreement) => {
			expect(agreement.student_user_id).toBe(student009UserId);
		});
	});
});
