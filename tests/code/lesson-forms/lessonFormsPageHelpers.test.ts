import { describe, expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchLessonFormsWithCounts } from '../../../src/pages/LessonForms';
import type { LessonFormRow } from '../../../src/types/lesson-agreements';

type QueryResult = { data: unknown; error: { message: string } | null };

function thenableResult(result: QueryResult) {
	const promise = Promise.resolve(result);
	return Object.assign(promise, {
		order: () => promise,
	});
}

function createClient(results: Record<string, QueryResult>): SupabaseClient {
	return {
		from: (table: string) => ({
			select: () => thenableResult(results[table] ?? { data: [], error: null }),
		}),
	} as unknown as SupabaseClient;
}

const formA: LessonFormRow = {
	id: 'form-a',
	name: 'Duo',
	payment_mode: 'subscription',
	min_participants: 2,
	max_participants: 2,
	event_mode: 'recurring',
	series_lesson_count: null,
	empty_class_policy: 'close',
	signup_policy: 'staff_assigned',
	min_age: null,
	max_age: null,
	is_active: true,
	created_at: '2026-01-01',
	updated_at: '2026-01-01',
	created_by: null,
	updated_by: null,
};

const formB: LessonFormRow = { ...formA, id: 'form-b', name: 'Trio', min_participants: 3, max_participants: 3 };

describe('fetchLessonFormsWithCounts', () => {
	it('returns the first query error and no rows', async () => {
		const result = await fetchLessonFormsWithCounts(
			createClient({
				lesson_forms: { data: [formA], error: { message: 'forms down' } },
				lesson_type_lesson_forms: { data: [], error: { message: 'links down' } },
				lesson_form_options: { data: [], error: null },
			}),
		);
		expect(result).toEqual({ lessonForms: [], error: 'forms down' });
	});

	it('counts linked subjects and options per form, defaulting missing counts to zero', async () => {
		const result = await fetchLessonFormsWithCounts(
			createClient({
				lesson_forms: { data: [formA, formB], error: null },
				lesson_type_lesson_forms: {
					data: [{ lesson_form_id: 'form-a' }, { lesson_form_id: 'form-a' }],
					error: null,
				},
				lesson_form_options: {
					data: [{ lesson_form_id: 'form-a' }, { lesson_form_id: 'form-b' }, { lesson_form_id: 'form-b' }],
					error: null,
				},
			}),
		);
		expect(result.error).toBeNull();
		expect(result.lessonForms).toEqual([
			{ ...formA, linked_subject_count: 2, option_count: 1 },
			{ ...formB, linked_subject_count: 0, option_count: 2 },
		]);
	});
});
