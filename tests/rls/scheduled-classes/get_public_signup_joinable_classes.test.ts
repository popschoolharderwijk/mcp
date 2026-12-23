import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { addDaysFromNow, formatDateToDb } from '../../../src/lib/date/date-format';
import { createClientAnon } from '../../db';
import { unwrap } from '../../utils';
import { type DatabaseState, setupDatabaseStateVerification } from '../db-state';
import { fixtures } from '../fixtures';
import { SCHEDULED_CLASSES } from '../seed-data-constants';

let initialState: DatabaseState;
const { setupState, verifyState } = setupDatabaseStateVerification();

beforeAll(async () => {
	initialState = await setupState();
});

afterAll(async () => {
	await verifyState(initialState);
});

const toddlerDateOfBirth = formatDateToDb(addDaysFromNow(-365));
const klankenpaleisTypeId = fixtures.requireLessonTypeId('Klankenpaleis');
const klankenpaleisToddlerFormId = fixtures.requireLessonFormId('Klankenpaleis', 'Klankenpaleis tot 4 jaar');
const klankenpaleisOlderFormId = fixtures.requireLessonFormId('Klankenpaleis', 'Klankenpaleis 4–6 jaar');
const guitarTypeId = fixtures.requireLessonTypeId('Gitaar');
const bandTypeId = fixtures.requireLessonTypeId('Band');
const bandFormId = fixtures.requireLessonFormId('Band', 'Bandcoaching');

/**
 * Public signup: anon may execute get_public_signup_joinable_classes.
 * Results are filtered by lesson type, lesson form, and date of birth.
 */
describe('RLS: get_public_signup_joinable_classes', () => {
	it('anon can execute get_public_signup_joinable_classes', async () => {
		const db = createClientAnon();
		const rows = unwrap(
			await db.rpc('get_public_signup_joinable_classes', {
				p_lesson_type_id: klankenpaleisTypeId,
				p_lesson_form_id: klankenpaleisToddlerFormId,
				p_date_of_birth: toddlerDateOfBirth,
			}),
		);
		expect(Array.isArray(rows)).toBe(true);
	});

	it('returns the seeded Klankenpaleis toddler class for a matching date of birth', async () => {
		const db = createClientAnon();
		const rows = unwrap(
			await db.rpc('get_public_signup_joinable_classes', {
				p_lesson_type_id: klankenpaleisTypeId,
				p_lesson_form_id: klankenpaleisToddlerFormId,
				p_date_of_birth: toddlerDateOfBirth,
			}),
		);
		expect(rows.map((row) => row.id)).toContain(SCHEDULED_CLASSES.KLANKENPALEIS_TODDLER_ID);
	});

	it('filters joinable classes by lesson_type_id', async () => {
		const db = createClientAnon();
		const rows = unwrap(
			await db.rpc('get_public_signup_joinable_classes', {
				p_lesson_type_id: guitarTypeId,
				p_lesson_form_id: klankenpaleisToddlerFormId,
				p_date_of_birth: toddlerDateOfBirth,
			}),
		);
		expect(rows).toHaveLength(0);
	});

	it('filters joinable classes by lesson_form_id', async () => {
		const db = createClientAnon();
		const rows = unwrap(
			await db.rpc('get_public_signup_joinable_classes', {
				p_lesson_type_id: klankenpaleisTypeId,
				p_lesson_form_id: klankenpaleisOlderFormId,
				p_date_of_birth: toddlerDateOfBirth,
			}),
		);
		expect(rows).toHaveLength(0);
	});

	it('Band plus Bandcoaching returns no joinable classes', async () => {
		const db = createClientAnon();
		const rows = unwrap(
			await db.rpc('get_public_signup_joinable_classes', {
				p_lesson_type_id: bandTypeId,
				p_lesson_form_id: bandFormId,
				p_date_of_birth: toddlerDateOfBirth,
			}),
		);
		expect(rows).toHaveLength(0);
	});
});
