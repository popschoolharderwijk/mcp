/**
 * Security hardening contracts for migration gaps and Supabase linter WARN findings.
 *
 * Strong contracts:
 * - anon SELECT privilege denied (lint 0026 / GraphQL exposure)
 * - anon EXECUTE grant denial with 42501 + "permission denied for function"
 * - FORCE RLS + authenticated EXECUTE catalog (migration checklist)
 * - get_class_roster_display_names allow + deny (behavior + authz)
 * - public bucket listing: sentinel object visible to service_role, hidden from clients
 *
 */
import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { addDaysFromNow, formatDateToDb, now } from '../../../src/lib/date/date-format';
import { createClientAnon, createClientAs, createClientBypassRLS } from '../../db';
import { expectInsufficientPrivilege, unwrap, unwrapError } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { SCHEDULED_CLASSES } from '../seed-data-constants';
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

/** Tables that must have FORCE RLS (defense-in-depth; no owner bypass). */
const TABLES_REQUIRING_FORCE_RLS = [
	'announcements',
	'app_settings',
	'email_templates',
	'stripe_checkout_invitations',
	'lesson_forms',
	'lesson_form_options',
	'lesson_type_lesson_forms',
	'scheduled_classes',
	'lesson_signup_requests',
	'no_lesson_periods',
	'signup_submit_attempts',
	'trial_lessons',
] as const;

/**
 * Sensitive tables: anon must not have SELECT privilege (empty RLS is not enough —
 * pg_graphql still exposes the object when GRANT SELECT exists).
 * Intentional public reference data (lesson_types, lesson_forms, lesson_form_options, lesson_type_lesson_forms, announcements) excluded.
 */
const TABLES_ANON_MUST_NOT_SELECT = [
	'app_settings',
	'email_templates',
	'stripe_checkout_invitations',
	'scheduled_classes',
	'lesson_signup_requests',
	'no_lesson_periods',
	'rooms',
	'signup_submit_attempts',
	'stripe_customers',
	'subscription_invoices',
	'subscriptions',
	'trial_lessons',
] as const;

/**
 * SECURITY DEFINER functions that must not be PostgREST-callable by authenticated.
 * Catalog contract via authenticated_has_execute_on (no redundant behavioral RPC calls).
 */
const AUTHENTICATED_MUST_NOT_EXECUTE: string[] = [
	'public.apply_audit_trail(regclass)',
	'public.auto_delete_noop_agenda_deviation()',
	'public.cascade_delete_agenda_events_for_source()',
	'public.check_lesson_type_has_no_agreements()',
	'public.check_teacher_lesson_type_has_no_agreements()',
	'public.check_teacher_not_own_student()',
	'public.cleanup_student_if_no_agreements(uuid)',
	'public.enforce_agenda_deviation_immutable_fields()',
	'public.enforce_agenda_deviation_validity()',
	'public.enforce_teachers_admin_fields()',
	'public.enforce_trial_lesson_nonprivileged_update()',
	'public.ensure_student_exists(uuid)',
	'public.handle_auth_user_email_update()',
	'public.handle_new_user()',
	'public.lesson_agreements_enforce_class_seat()',
	'public.lesson_agreements_enforce_commitment()',
	'public.prevent_last_site_admin_removal()',
	'public.prevent_owner_participant_removal()',
	'public.prevent_profile_dob_tampering()',
	'public.prevent_profile_email_change()',
	'public.prevent_user_id_change()',
	'public.recompute_fixed_series_end_dates()',
	'public.scheduled_classes_enforce_catalog()',
	'public.scheduled_classes_enforce_room_capacity()',
	'public.scheduled_classes_refresh_status()',
	'public.scheduled_classes_sync_forming_start()',
	'public.set_audit_fields()',
	'public.sync_scheduled_class_agenda_event()',
	'public.sync_scheduled_class_event_participants(uuid)',
	'public.sync_scheduled_class_participants_on_agreement()',
	'public.sync_signup_and_agenda_on_trial_cancelled()',
	'public.sync_signup_status_on_trial_given()',
	'public.trg_recompute_fixed_series_end_dates()',
	'public.trigger_cleanup_student_on_agreement_delete()',
	'public.trigger_ensure_student_on_agreement_insert()',
	'public.validate_agenda_event_source()',
	'private._has_role(uuid, app_role)',
];

/**
 * RLS helpers live in schema `private` (not PostgREST-exposed). Authenticated may
 * EXECUTE them for policy evaluation, but `/rest/v1/rpc/<name>` must not resolve them.
 */
const PRIVATE_HELPERS_NOT_POSTGREST_RPC: {
	name: string;
	args: Record<string, unknown>;
}[] = [
	{ name: 'is_student', args: { _user_id: '00000000-0000-0000-0000-000000000001' } },
	{ name: 'is_teacher', args: { _user_id: '00000000-0000-0000-0000-000000000001' } },
	{ name: 'get_teacher_user_id', args: { _user_id: '00000000-0000-0000-0000-000000000001' } },
	{
		name: 'is_agenda_participant',
		args: { ev_id: '00000000-0000-0000-0000-000000000001', uid: '00000000-0000-0000-0000-000000000001' },
	},
	{ name: 'can_manage_agenda_event', args: { ev_id: '00000000-0000-0000-0000-000000000001' } },
	{ name: 'is_agenda_event_owner', args: { ev_id: '00000000-0000-0000-0000-000000000001' } },
];

/**
 * SECURITY DEFINER RPCs that must not be executable by anon.
 * Asserted via live RPC + grant-denial shape (no anon_has_execute_on helper yet).
 */
const ANON_MUST_NOT_EXECUTE_RPCS: {
	name: string;
	args: Record<string, unknown>;
}[] = [
	{
		name: 'get_class_roster_display_names',
		args: {
			_scheduled_class_id: '00000000-0000-0000-0000-000000000001',
			_on_date: '2026-01-01',
		},
	},
	{
		name: 'get_signup_requests_paginated',
		args: {
			p_limit: 20,
			p_offset: 0,
			p_search: null,
			p_status: 'open',
			p_view: 'all',
			p_sort_column: null,
			p_sort_direction: 'desc',
		},
	},
	{
		name: 'get_mandates_paginated',
		args: {
			p_limit: 20,
			p_offset: 0,
			p_search: null,
			p_tab: 'pending',
			p_sort_column: null,
			p_sort_direction: 'desc',
		},
	},
	{
		name: 'get_mandates_tab_counts',
		args: {},
	},
	{
		name: 'submit_trial_decision',
		args: { p_trial_id: '00000000-0000-0000-0000-000000000001', p_decision: 'confirm' },
	},
	{ name: 'ensure_student_exists', args: { _user_id: '00000000-0000-0000-0000-000000000001' } },
	{
		name: 'cleanup_student_if_no_agreements',
		args: { _user_id: '00000000-0000-0000-0000-000000000001' },
	},
	{
		name: 'sync_scheduled_class_event_participants',
		args: { _event_id: '00000000-0000-0000-0000-000000000001' },
	},
];

/** 1×1 PNG — enough for storage upload without depending on local fixtures. */
const SENTINEL_PNG = Uint8Array.from(
	atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
	(c) => c.charCodeAt(0),
);

function expectPrivilegeDeniedForFunction(error: { message: string; code: string }): void {
	expect(error.code).toBe('42501');
	expect(error.message.toLowerCase()).toContain('permission denied for function');
}

/** Seed Band agreements current on `CURRENT_DATE` (001/002 ended; 004/007 not started). */
function currentBandRosterIds(excludeUserId: string | null): string[] {
	const ids = [
		fixtures.requireUserId(TestUsers.STUDENT_003),
		fixtures.requireUserId(TestUsers.STUDENT_005),
		fixtures.requireUserId(TestUsers.STUDENT_006),
		fixtures.requireUserId(TestUsers.STUDENT_008),
	].sort();
	return ids.filter((studentUserId) => studentUserId !== excludeUserId);
}

/**
 * Lint 0025 contract: after dropping broad SELECT on a public bucket, clients must not
 * enumerate objects. Prove with a service_role sentinel that exists, then assert clients
 * do not see that name (empty list is only meaningful when the sentinel is known present).
 */
async function assertClientCannotListSentinel(options: {
	bucket: 'avatars' | 'announcement-images';
	listAs: 'anon' | 'authenticated';
}): Promise<void> {
	const path = `security-hardening-sentinel-${crypto.randomUUID()}.png`;
	const contentType = 'image/png';

	const { error: uploadError } = await dbNoRLS.storage.from(options.bucket).upload(path, SENTINEL_PNG, {
		contentType,
		upsert: false,
	});
	expect(uploadError).toBeNull();

	const serviceList = await dbNoRLS.storage.from(options.bucket).list('', { search: path });
	expect(serviceList.error).toBeNull();
	expect(serviceList.data?.some((obj) => obj.name === path)).toBe(true);

	const client = options.listAs === 'anon' ? createClientAnon() : await createClientAs(TestUsers.STUDENT_001);
	const clientList = await client.storage.from(options.bucket).list('', { search: path });

	await dbNoRLS.storage.from(options.bucket).remove([path]);

	expect(clientList.error).toBeNull();
	expect(clientList.data?.some((obj) => obj.name === path) ?? false).toBe(false);
}

describe('Security hardening: FORCE ROW LEVEL SECURITY', () => {
	for (const table of TABLES_REQUIRING_FORCE_RLS) {
		it(`${table} has FORCE ROW LEVEL SECURITY`, async () => {
			expect(
				unwrap(
					await dbNoRLS.rpc('check_rls_forced', {
						p_table_name: table,
					}),
				),
			).toBe(true);
		});
	}
});

describe('Security hardening: authenticated must not EXECUTE internal SECURITY DEFINER functions', () => {
	for (const regprocedure of AUTHENTICATED_MUST_NOT_EXECUTE) {
		it(`authenticated has no EXECUTE on ${regprocedure}`, async () => {
			const data = unwrap(
				await dbNoRLS.rpc('authenticated_has_execute_on', {
					p_regprocedure: regprocedure,
				}),
			);
			expect(data).toBe(false);
		});
	}
});

describe('Security hardening: private RLS helpers are not PostgREST RPCs', () => {
	for (const rpc of PRIVATE_HELPERS_NOT_POSTGREST_RPC) {
		it(`authenticated cannot call ${rpc.name} via Data API`, async () => {
			const db = await createClientAs(TestUsers.STUDENT_001);
			const result = await db.rpc(rpc.name as 'can_delete_user', rpc.args as never);
			expect(result.data).toBeNull();
			expect(result.error).not.toBeNull();
		});
	}
});

describe('Security hardening: anon must not EXECUTE SECURITY DEFINER RPCs', () => {
	for (const rpc of ANON_MUST_NOT_EXECUTE_RPCS) {
		it(`anon cannot call ${rpc.name}`, async () => {
			const db = createClientAnon();
			const result = await db.rpc(rpc.name as 'get_class_roster_display_names', rpc.args as never);

			expect(result.data).toBeNull();
			expect(result.error).not.toBeNull();
			expectPrivilegeDeniedForFunction(result.error as { message: string; code: string });
		});
	}
});

describe('Security hardening: anon must not have SELECT privilege on sensitive tables', () => {
	for (const table of TABLES_ANON_MUST_NOT_SELECT) {
		it(`anon SELECT on ${table} is privilege-denied (not empty RLS)`, async () => {
			const db = createClientAnon();
			expectInsufficientPrivilege(
				unwrapError(
					await db
						.from(table as 'stripe_customers')
						.select('*')
						.limit(1),
				),
			);
		});
	}
});

describe('Security hardening: get_class_roster_display_names authorization', () => {
	it('class teacher can read current Band roster display names', async () => {
		const onDate = formatDateToDb(now());
		const expectedIds = currentBandRosterIds(null);
		const teacherDb = await createClientAs(TestUsers.TEACHER_EVE);
		const rows = unwrap(
			await teacherDb.rpc('get_class_roster_display_names', {
				_scheduled_class_id: SCHEDULED_CLASSES.BAND_ID,
				_on_date: onDate,
			}),
		);

		expect(rows.map((row) => row.student_user_id).sort()).toEqual(expectedIds);
	});

	it('seated Band student can read classmates display names', async () => {
		const onDate = formatDateToDb(now());
		const studentUserId = fixtures.requireUserId(TestUsers.STUDENT_005);
		const expectedIds = currentBandRosterIds(studentUserId);
		const studentDb = await createClientAs(TestUsers.STUDENT_005);
		const rows = unwrap(
			await studentDb.rpc('get_class_roster_display_names', {
				_scheduled_class_id: SCHEDULED_CLASSES.BAND_ID,
				_on_date: onDate,
			}),
		);

		expect(rows.map((row) => row.student_user_id).sort()).toEqual(expectedIds);
		expect(rows.some((row) => row.student_user_id === studentUserId)).toBe(false);
	});

	it('unrelated authenticated user cannot read Band class roster', async () => {
		const onDate = formatDateToDb(now());
		const outsiderDb = await createClientAs(TestUsers.STUDENT_009);
		const result = await outsiderDb.rpc('get_class_roster_display_names', {
			_scheduled_class_id: SCHEDULED_CLASSES.BAND_ID,
			_on_date: onDate,
		});

		// In-function authz (EXECUTE stays): must be SQLSTATE 42501, not a vague message match.
		expectInsufficientPrivilege(unwrapError(result));
	});
});

describe('Security hardening: get_public_signup_joinable_classes public execute', () => {
	it('anon can call get_public_signup_joinable_classes and sees the seeded Klankenpaleis toddler class', async () => {
		const db = createClientAnon();
		const rows = unwrap(
			await db.rpc('get_public_signup_joinable_classes', {
				p_lesson_type_id: fixtures.requireLessonTypeId('Klankenpaleis'),
				p_lesson_form_id: fixtures.requireLessonFormId('Klankenpaleis', 'Klankenpaleis tot 4 jaar'),
				p_date_of_birth: formatDateToDb(addDaysFromNow(-365)),
			}),
		);

		expect(rows.map((row) => row.id)).toContain(SCHEDULED_CLASSES.KLANKENPALEIS_TODDLER_ID);
	});
});

describe('Security hardening: public buckets must not allow listing', () => {
	it('authenticated cannot enumerate sentinel in public avatars bucket', async () => {
		await assertClientCannotListSentinel({ bucket: 'avatars', listAs: 'authenticated' });
	});

	it('anon cannot enumerate sentinel in public announcement-images bucket', async () => {
		await assertClientCannotListSentinel({ bucket: 'announcement-images', listAs: 'anon' });
	});

	it('authenticated cannot enumerate sentinel in public announcement-images bucket', async () => {
		await assertClientCannotListSentinel({
			bucket: 'announcement-images',
			listAs: 'authenticated',
		});
	});
});
