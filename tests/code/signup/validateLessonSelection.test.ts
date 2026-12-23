import { describe, expect, it } from 'bun:test';
import type { SignupRequest } from '../../../supabase/functions/submit-signup-request/types';
import { validateLessonSelection } from '../../../supabase/functions/submit-signup-request/validateLessonSelection';

const LESSON_TYPE_ID = '11111111-1111-1111-1111-111111111111';
const LESSON_FORM_ID = '22222222-2222-2222-2222-222222222222';
const LESSON_OPTION_ID = '33333333-3333-3333-3333-333333333333';
const CLASS_ID = '44444444-4444-4444-4444-444444444444';

type TableRow = Record<string, unknown> | null;

function createSupabaseMock(tables: Record<string, TableRow>, joinable: { id: string }[] = []) {
	return {
		from: (table: string) => {
			const query = {
				eq: () => query,
				single: () => Promise.resolve({ data: tables[table] ?? null, error: null }),
				maybeSingle: () => Promise.resolve({ data: tables[table] ?? null, error: null }),
			};
			return {
				select: () => query,
			};
		},
		rpc: () => Promise.resolve({ data: joinable, error: null }),
	} as unknown as Parameters<typeof validateLessonSelection>[0];
}

const baseBody: SignupRequest = {
	lesson_type_id: LESSON_TYPE_ID,
	lesson_form_id: LESSON_FORM_ID,
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	date_of_birth: '2010-05-01',
};

const activeLessonType = { id: LESSON_TYPE_ID, is_active: true };
const activeLessonForm = {
	id: LESSON_FORM_ID,
	is_active: true,
	signup_policy: 'join_class' as const,
	min_age: null,
	max_age: null,
};
const activeLink = { is_active: true };

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

describe('validateLessonSelection', () => {
	it('accepts a join-class signup that leaves class selection to staff', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			lesson_forms: activeLessonForm,
			lesson_type_lesson_forms: activeLink,
		});

		const result = await validateLessonSelection(supabase, baseBody);
		expect(result).toEqual({
			ok: true,
			lessonFormOptionId: null,
			scheduledClassId: null,
		});
	});

	it('rejects a join-class signup that picks an option without a class', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			lesson_forms: activeLessonForm,
			lesson_type_lesson_forms: activeLink,
		});

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			lesson_form_option_id: LESSON_OPTION_ID,
		});
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe(
			'Optie kiezen is niet mogelijk voor deze lesvorm',
		);
	});

	it('rejects inactive lesson types', async () => {
		const supabase = createSupabaseMock({
			lesson_types: { id: LESSON_TYPE_ID, is_active: false },
			lesson_forms: activeLessonForm,
			lesson_type_lesson_forms: activeLink,
		});

		const result = await validateLessonSelection(supabase, baseBody);
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe(
			'Lestype niet beschikbaar',
		);
	});

	it('accepts a matching lesson form option for a staff-assigned form', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			lesson_forms: { ...activeLessonForm, signup_policy: 'staff_assigned' },
			lesson_type_lesson_forms: activeLink,
			lesson_form_options: { id: LESSON_OPTION_ID, lesson_form_id: LESSON_FORM_ID },
		});

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			lesson_form_option_id: LESSON_OPTION_ID,
		});
		expect(result).toEqual({
			ok: true,
			lessonFormOptionId: LESSON_OPTION_ID,
			scheduledClassId: null,
		});
	});

	it('copies the class lesson form option when joining a joinable class', async () => {
		const supabase = createSupabaseMock(
			{
				lesson_types: activeLessonType,
				lesson_forms: activeLessonForm,
				lesson_type_lesson_forms: activeLink,
				scheduled_classes: {
					id: CLASS_ID,
					lesson_form_id: LESSON_FORM_ID,
					lesson_form_option_id: LESSON_OPTION_ID,
				},
				lesson_form_options: { id: LESSON_OPTION_ID, lesson_form_id: LESSON_FORM_ID },
			},
			[{ id: CLASS_ID }],
		);

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			scheduled_class_id: CLASS_ID,
		});
		expect(result).toEqual({
			ok: true,
			lessonFormOptionId: LESSON_OPTION_ID,
			scheduledClassId: CLASS_ID,
		});
	});

	it('rejects a class that is not joinable', async () => {
		const supabase = createSupabaseMock(
			{
				lesson_types: activeLessonType,
				lesson_forms: activeLessonForm,
				lesson_type_lesson_forms: activeLink,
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

	it('rejects lesson form options that do not belong to the lesson form', async () => {
		const supabase = createSupabaseMock({
			lesson_types: activeLessonType,
			lesson_forms: { ...activeLessonForm, signup_policy: 'staff_assigned' },
			lesson_type_lesson_forms: activeLink,
			lesson_form_options: { id: LESSON_OPTION_ID, lesson_form_id: 'other-form' },
		});

		const result = await validateLessonSelection(supabase, {
			...baseBody,
			lesson_form_option_id: LESSON_OPTION_ID,
		});
		expect(result.ok).toBe(false);
		expect(await readError((result as { ok: false; response: Response }).response)).toBe('Optie niet beschikbaar');
	});
});
