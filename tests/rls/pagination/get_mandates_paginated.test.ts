import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createClientAs, createClientBypassRLS } from '../../db';
import { unwrap, unwrapSingleRow } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { TestUsers } from '../test-users';

interface PaginatedMandatesResponse {
	data: Array<{
		lesson_agreement_id: string;
		parent_email: string | null;
		end_date: string | null;
		days_waiting: number | null;
		subscription_status: string | null;
		lifecycle_status: string | null;
		student: {
			first_name: string | null;
			last_name: string | null;
			email: string | null;
		};
	}>;
	total_count: number;
	limit: number;
	offset: number;
}

function mandateStudentSortLabel(row: PaginatedMandatesResponse['data'][number]): string {
	const fromNames = `${row.student.first_name ?? ''} ${row.student.last_name ?? ''}`.trim();
	return fromNames || row.student.email || '';
}

function requireMandateRow(
	row: PaginatedMandatesResponse['data'][number] | undefined,
	label: string,
): PaginatedMandatesResponse['data'][number] {
	if (row === undefined) {
		throw new Error(`expected ${label}`);
	}
	return row;
}

interface MandatesTabCountsResponse {
	active: number;
	canceled: number;
	pending: number;
	unsent: number;
}

const PREFIX = 'rls_mandates_paginated';
const FAKE_CUSTOMER = `cus_${PREFIX}`;
const FAKE_PRICE = `price_${PREFIX}`;

describe('RLS: get_mandates_paginated + get_mandates_tab_counts', () => {
	let initialState: DatabaseState;
	const { setupState, verifyState } = setupDatabaseStateVerification();
	const dbNoRLS = createClientBypassRLS();

	const agreementUnsent = fixtures.requireAgreementId(TestUsers.STUDENT_009, TestUsers.TEACHER_ALICE);
	const agreementPending = fixtures.requireAgreementId(TestUsers.STUDENT_010, TestUsers.TEACHER_ALICE);
	const agreementActive = fixtures.requireAgreementId(TestUsers.STUDENT_026, TestUsers.TEACHER_BOB);
	const agreementCanceled = fixtures.requireAgreementId(TestUsers.STUDENT_020, TestUsers.TEACHER_ALICE);
	const fixtureAgreementIds = [agreementUnsent, agreementPending, agreementActive, agreementCanceled];
	let originalAgreements: Array<{
		id: string;
		is_active: boolean;
		end_date: string | null;
		stripe_schedule_id: string | null;
	}> = [];

	beforeAll(async () => {
		initialState = await setupState();

		originalAgreements = unwrap(
			await dbNoRLS
				.from('lesson_agreements')
				.select('id, is_active, end_date, stripe_schedule_id')
				.in('id', fixtureAgreementIds),
		) as typeof originalAgreements;

		unwrap(
			await dbNoRLS
				.from('lesson_agreements')
				.update({ is_active: true, end_date: null, stripe_schedule_id: null })
				.in('id', fixtureAgreementIds)
				.select('id'),
		);

		unwrapSingleRow(
			await dbNoRLS
				.from('stripe_checkout_invitations')
				.insert({
					lesson_agreement_id: agreementPending,
					recipient_email: 'ouder-pending@example.com',
					sent_at: '2026-10-01T10:00:00Z',
				})
				.select('id')
				.single(),
		);

		unwrap(
			await dbNoRLS
				.from('lesson_agreements')
				.update({ stripe_schedule_id: `sched_${PREFIX}_active` })
				.eq('id', agreementActive)
				.select('id'),
		);

		unwrapSingleRow(
			await dbNoRLS
				.from('subscriptions')
				.insert({
					lesson_agreement_id: agreementActive,
					stripe_customer_id: FAKE_CUSTOMER,
					stripe_price_id: FAKE_PRICE,
					stripe_schedule_id: `sched_${PREFIX}_active`,
					stripe_subscription_id: `sub_${PREFIX}_active`,
					status: 'active',
				})
				.select('id')
				.single(),
		);

		unwrapSingleRow(
			await dbNoRLS
				.from('subscriptions')
				.insert({
					lesson_agreement_id: agreementCanceled,
					stripe_customer_id: FAKE_CUSTOMER,
					stripe_price_id: FAKE_PRICE,
					stripe_schedule_id: `sched_${PREFIX}_canceled`,
					stripe_subscription_id: `sub_${PREFIX}_canceled`,
					status: 'canceled',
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
				.in('stripe_subscription_id', [`sub_${PREFIX}_active`, `sub_${PREFIX}_canceled`])
				.select('id'),
		);
		unwrap(
			await dbNoRLS
				.from('stripe_checkout_invitations')
				.delete()
				.eq('lesson_agreement_id', agreementPending)
				.select('id'),
		);
		for (const row of originalAgreements) {
			unwrap(
				await dbNoRLS
					.from('lesson_agreements')
					.update({
						is_active: row.is_active,
						end_date: row.end_date,
						stripe_schedule_id: row.stripe_schedule_id,
					})
					.eq('id', row.id)
					.select('id'),
			);
		}
		await verifyState(initialState);
	});

	it('site_admin sees unsent, pending, active, and canceled tabs with parent_email and end_date', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);

		const unsent = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_tab: 'unsent',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(unsent.data.map((row) => row.lesson_agreement_id)).toContain(agreementUnsent);
		expect(Object.hasOwn(unsent.data[0] ?? {}, 'parent_email')).toBe(true);
		expect(Object.hasOwn(unsent.data[0] ?? {}, 'end_date')).toBe(true);

		const pending = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_tab: 'pending',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(pending.data.map((row) => row.lesson_agreement_id)).toContain(agreementPending);

		const active = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_tab: 'active',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(active.data.map((row) => row.lesson_agreement_id)).toContain(agreementActive);
		const activeRow = active.data.find((row) => row.lesson_agreement_id === agreementActive);
		expect(activeRow?.subscription_status).toBe('active');
		expect(activeRow?.lifecycle_status).toBe('active');

		const canceled = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 100,
				p_offset: 0,
				p_tab: 'canceled',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(canceled.data.map((row) => row.lesson_agreement_id)).toContain(agreementCanceled);
	});

	it('teacher and student get empty envelope and zero tab counts', async () => {
		const teacher = await createClientAs(TestUsers.TEACHER_ALICE);
		const student = await createClientAs(TestUsers.STUDENT_009);

		const teacherPage = unwrap(
			await teacher.rpc('get_mandates_paginated', {
				p_limit: 20,
				p_offset: 0,
				p_tab: 'pending',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(teacherPage.data).toEqual([]);
		expect(teacherPage.total_count).toBe(0);

		const studentPage = unwrap(
			await student.rpc('get_mandates_paginated', {
				p_limit: 20,
				p_offset: 0,
				p_tab: 'active',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(studentPage.data).toEqual([]);
		expect(studentPage.total_count).toBe(0);

		const teacherCounts = unwrap(
			await teacher.rpc('get_mandates_tab_counts'),
		) as unknown as MandatesTabCountsResponse;
		expect(teacherCounts).toEqual({ active: 0, canceled: 0, pending: 0, unsent: 0 });

		const studentCounts = unwrap(
			await student.rpc('get_mandates_tab_counts'),
		) as unknown as MandatesTabCountsResponse;
		expect(studentCounts).toEqual({ active: 0, canceled: 0, pending: 0, unsent: 0 });
	});

	it('privileged tab counts include the fixture-driven pending, active, and canceled rows', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const counts = unwrap(await db.rpc('get_mandates_tab_counts')) as unknown as MandatesTabCountsResponse;
		// Seed has no invites/subscriptions; only this suite's fixtures create these buckets.
		expect(counts.active).toBe(1);
		expect(counts.canceled).toBe(1);
		expect(counts.pending).toBe(1);
		const unsentPage = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 1,
				p_offset: 0,
				p_tab: 'unsent',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(counts.unsent).toBe(unsentPage.total_count);
		expect(unsentPage.total_count).not.toBe(0);
	});

	it('search matches invite recipient email on pending tab', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const result = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 20,
				p_offset: 0,
				p_tab: 'pending',
				p_search: 'ouder-pending',
			}),
		) as unknown as PaginatedMandatesResponse;
		expect(result.total_count).toBe(1);
		expect(result.data).toHaveLength(1);
		expect(result.data[0]?.lesson_agreement_id).toBe(agreementPending);
	});

	it('paginates unsent rows with envelope limit/offset and disjoint pages', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const page1 = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 1,
				p_offset: 0,
				p_tab: 'unsent',
				p_sort_column: 'student',
				p_sort_direction: 'asc',
			}),
		) as unknown as PaginatedMandatesResponse;
		const page2 = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 1,
				p_offset: 1,
				p_tab: 'unsent',
				p_sort_column: 'student',
				p_sort_direction: 'asc',
			}),
		) as unknown as PaginatedMandatesResponse;

		expect(page1.limit).toBe(1);
		expect(page1.offset).toBe(0);
		expect(page1.data).toHaveLength(1);
		expect(page2.limit).toBe(1);
		expect(page2.offset).toBe(1);
		expect(page2.data).toHaveLength(1);
		expect(page2.total_count).toBe(page1.total_count);
		expect(page1.data[0]?.lesson_agreement_id).not.toBe(page2.data[0]?.lesson_agreement_id);
	});

	it('sorts unsent rows by student display name ascending then descending', async () => {
		const db = await createClientAs(TestUsers.SITE_ADMIN);
		const asc = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 2,
				p_offset: 0,
				p_tab: 'unsent',
				p_sort_column: 'student',
				p_sort_direction: 'asc',
			}),
		) as unknown as PaginatedMandatesResponse;
		const desc = unwrap(
			await db.rpc('get_mandates_paginated', {
				p_limit: 2,
				p_offset: 0,
				p_tab: 'unsent',
				p_sort_column: 'student',
				p_sort_direction: 'desc',
			}),
		) as unknown as PaginatedMandatesResponse;

		expect(asc.data).toHaveLength(2);
		expect(desc.data).toHaveLength(2);
		const ascFirstRow = requireMandateRow(asc.data[0], 'asc first');
		const ascSecondRow = requireMandateRow(asc.data[1], 'asc second');
		const descFirstRow = requireMandateRow(desc.data[0], 'desc first');
		expect(ascFirstRow.lesson_agreement_id).not.toBe(descFirstRow.lesson_agreement_id);

		const ascFirst = mandateStudentSortLabel(ascFirstRow);
		const ascSecond = mandateStudentSortLabel(ascSecondRow);
		const descFirst = mandateStudentSortLabel(descFirstRow);
		expect([ascFirst, ascSecond].toSorted((a, b) => a.localeCompare(b))).toEqual([ascFirst, ascSecond]);
		expect([ascFirst, descFirst].toSorted((a, b) => a.localeCompare(b))).toEqual([ascFirst, descFirst]);
	});
});
