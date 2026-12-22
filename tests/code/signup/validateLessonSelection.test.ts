import { describe, expect, it } from 'bun:test';
import type { SignupRequest } from '../../../supabase/functions/submit-signup-request/types';
import { validateLessonSelection } from '../../../supabase/functions/submit-signup-request/validateLessonSelection';

const LESSON_TYPE_ID = '11111111-1111-1111-1111-111111111111';
const OFFERING_ID = '22222222-2222-2222-2222-222222222222';
const LESSON_OPTION_ID = '33333333-3333-3333-3333-333333333333';
const CLASS_ID = '44444444-4444-4444-4444-444444444444';

type TableRow = Record<string, unknown> | null;

function createSupabaseMock(tables: Record<string, TableRow>, joinable: { id: string }[] = []) {
	return {
		from: (table: string) => ({
			select: () => ({
				eq: () => ({
					single: () => Promise.resolve({ data: tables[table] ?? null, error: null }),
					maybeSingle: () => Promise.resolve({ data: tables[table] ?? null, error: null }),
				}),
			}),
		}),
		rpc: () => Promise.resolve({ data: joinable, error: null }),
	} as unknown as Parameters<typeof validateLessonSelection>[0];
}

const baseBody: SignupRequest = {
	lesson_type_id: LESSON_TYPE_ID,
	offering_id: OFFERING_ID,
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	date_of_birth: '2010-05-01',
};

const activeLessonType = { id: LESSON_TYPE_ID, is_active: true };
const activeOffering = {
	id: OFFERING_ID,
	lesson_type_id: LESSON_TYPE_ID,
	is_active: true,
	signup_policy: 'join_class' as const,
	min_age: null,
	max_age: null,
};

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

describe('validateLessonSelection', () => {
	it('accepts a join-class signup that leaves class selection to staff', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			offerings: activeOffering,
		});

		const result = await validateLessonSelection(supabase, baseBody);
		expect(result).toEqual({
			ok: true,
			offeringOptionId: null,
			scheduledClassId: null,
		});
	});

	it('rejects a join-class signup that picks an option without a class', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			offerings: activeOffering,
		});

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			offering_option_id: LESSON_OPTION_ID,
		});
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe(
			'Optie kiezen is niet mogelijk voor dit aanbod',
		);
	});

	it('rejects inactive lesson types', async () => {
		const supabase = createSupabaseMock({
			lesson_types: { id: LESSON_TYPE_ID, is_active: false },
			offerings: activeOffering,
		});

		const result = await validateLessonSelection(supabase, baseBody);
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe(
			'Lestype niet beschikbaar',
		);
	});

	it('accepts a matching offering option for a staff-assigned offering', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			offerings: { ...activeOffering, signup_policy: 'staff_assigned' },
			offering_options: { id: LESSON_OPTION_ID, offering_id: OFFERING_ID },
		});

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			offering_option_id: LESSON_OPTION_ID,
		});
		expect(result).toEqual({
			ok: true,
			offeringOptionId: LESSON_OPTION_ID,
			scheduledClassId: null,
		});
	});

	it('copies the class offering option when joining a joinable class', async () => {
		const supabase = createSupabaseMock(
			{
				lesson_types: activeLessonType,
				offerings: activeOffering,
				scheduled_classes: { id: CLASS_ID, offering_id: OFFERING_ID, offering_option_id: LESSON_OPTION_ID },
				offering_options: { id: LESSON_OPTION_ID, offering_id: OFFERING_ID },
			},
			[{ id: CLASS_ID }],
		);

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			scheduled_class_id: CLASS_ID,
		});
		expect(result).toEqual({
			ok: true,
			offeringOptionId: LESSON_OPTION_ID,
			scheduledClassId: CLASS_ID,
		});
	});

	it('rejects a class that is not joinable', async () => {
		const supabase = createSupabaseMock(
			{
				lesson_types: activeLessonType,
				offerings: activeOffering,
			},
			[],
		);

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			scheduled_class_id: CLASS_ID,
		});
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe('Klas niet beschikbaar');
	});

	it('rejects offering options that do not belong to the offering', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			offerings: { ...activeOffering, signup_policy: 'staff_assigned' },
			offering_options: { id: LESSON_OPTION_ID, offering_id: 'other-offering' },
		});

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			offering_option_id: LESSON_OPTION_ID,
		});
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe('Optie niet beschikbaar');
	});
});
