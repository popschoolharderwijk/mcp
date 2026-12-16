import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { PAGINATION, SIGNUP_REQUESTS, TRIAL_LESSONS } from '../seed-data-constants';
import { TestUsers } from '../test-users';

interface PaginatedSignupRequestsResponse {
	data: Array<{
		id: string;
		email: string;
		status: string;
		first_name: string;
		last_name: string;
	}>;
	total_count: number;
	limit: number;
	offset: number;
}

/**
 * Access tests for get_signup_requests_paginated (SECURITY DEFINER).
 *
 * Access matches canLoadSignupRequestsPage: privileged see all views;
 * teachers only p_view=trials for their own non-cancelled trials; others empty.
 */
describe('RLS: get_signup_requests_paginated', () => {
	let initialState: DatabaseState;
	const { setupState, verifyState } = setupDatabaseStateVerification();

	beforeAll(async () => {
		initialState = await setupState();
	});

	afterAll(async () => {
		await verifyState(initialState);
	});

	it('site_admin sees all signup requests', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 1000,
				p_offset: 0,
				p_status: undefined,
				p_view: 'all',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(SIGNUP_REQUESTS.TOTAL);
		expect(result.data).toHaveLength(SIGNUP_REQUESTS.TOTAL);
	});

	it('site_admin open filter matches open funnel statuses', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 1000,
				p_offset: 0,
				p_status: 'open',
				p_view: 'all',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(SIGNUP_REQUESTS.OPEN);
		expect(result.data).toHaveLength(SIGNUP_REQUESTS.OPEN);
	});

	it('site_admin trials view returns only active-trial signups', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 1000,
				p_offset: 0,
				p_status: undefined,
				p_view: 'trials',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(SIGNUP_REQUESTS.WITH_ACTIVE_TRIAL);
		expect(result.data).toHaveLength(TRIAL_LESSONS.ACTIVE);
	});

	it('teacher with p_view=all gets zero rows', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_status: undefined,
				p_view: 'all',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(0);
		expect(result.data).toHaveLength(0);
	});

	it('teacher with p_view=trials sees only own active trials', async () => {
		const db = await createClientAs(TestUsers.TEACHER_ALICE);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_status: undefined,
				p_view: 'trials',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(TRIAL_LESSONS.ACTIVE_BY_TEACHER.ALICE);
		expect(result.data).toHaveLength(TRIAL_LESSONS.ACTIVE_BY_TEACHER.ALICE);
	});

	it('student gets zero rows', async () => {
		const db = await createClientAs(TestUsers.STUDENT_001);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_status: undefined,
				p_view: 'all',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(0);
		expect(result.data).toHaveLength(0);
	});

	it('paginates without overlapping ids across pages', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const page1 = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: PAGINATION.PAGE_SIZE,
				p_offset: 0,
				p_status: undefined,
				p_view: 'all',
				p_sort_column: 'created_at',
				p_sort_direction: 'desc',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		const page2 = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: PAGINATION.PAGE_SIZE,
				p_offset: PAGINATION.PAGE_SIZE,
				p_status: undefined,
				p_view: 'all',
				p_sort_column: 'created_at',
				p_sort_direction: 'desc',
			}),
		) as unknown as PaginatedSignupRequestsResponse;

		expect(page1.total_count).toBe(SIGNUP_REQUESTS.TOTAL);
		expect(page2.total_count).toBe(SIGNUP_REQUESTS.TOTAL);
		expect(page1.data).toHaveLength(PAGINATION.PAGE_SIZE);
		expect(page2.data).toHaveLength(PAGINATION.PAGE_SIZE);

		const page1Ids = page1.data.map((row) => row.id);
		const page2Ids = page2.data.map((row) => row.id);
		expect(new Set([...page1Ids, ...page2Ids]).size).toBe(PAGINATION.PAGE_SIZE * 2);
	});

	it('paginates trials by trial_scheduled_date without overlapping ids', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const page1 = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: PAGINATION.PAGE_SIZE,
				p_offset: 0,
				p_status: undefined,
				p_view: 'trials',
				p_sort_column: 'trial_scheduled_date',
				p_sort_direction: 'desc',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		const page2 = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: PAGINATION.PAGE_SIZE,
				p_offset: PAGINATION.PAGE_SIZE,
				p_status: undefined,
				p_view: 'trials',
				p_sort_column: 'trial_scheduled_date',
				p_sort_direction: 'desc',
			}),
		) as unknown as PaginatedSignupRequestsResponse;

		expect(page1.total_count).toBe(TRIAL_LESSONS.ACTIVE);
		expect(page2.total_count).toBe(TRIAL_LESSONS.ACTIVE);
		expect(page1.data).toHaveLength(PAGINATION.PAGE_SIZE);
		expect(page2.data).toHaveLength(PAGINATION.PAGE_SIZE);

		const page1Ids = page1.data.map((row) => row.id);
		const page2Ids = page2.data.map((row) => row.id);
		expect(new Set([...page1Ids, ...page2Ids]).size).toBe(PAGINATION.PAGE_SIZE * 2);
	});

	it('invalid status text returns zero rows without error', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const result = unwrap(
			await db.rpc('get_signup_requests_paginated', {
				p_limit: 20,
				p_offset: 0,
				p_status: 'not_a_real_status',
				p_view: 'all',
			}),
		) as unknown as PaginatedSignupRequestsResponse;
		expect(result.total_count).toBe(0);
		expect(result.data).toHaveLength(0);
	});
});
