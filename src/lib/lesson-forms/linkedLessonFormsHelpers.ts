import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { LessonFormRow } from '@/types/lesson-agreements';

type LessonFormsClient = SupabaseClient<Database>;

type LinkedLessonFormRow = LessonFormRow & { link_is_active: boolean };

type LinkJoinRow = {
	is_active: boolean;
	lesson_forms: LessonFormRow | LessonFormRow[] | null;
};

function firstForm(value: LessonFormRow | LessonFormRow[] | null): LessonFormRow | null {
	if (value == null) return null;
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** Active school-wide forms opted in for one subject. */
export async function fetchLinkedLessonForms(
	client: LessonFormsClient,
	lessonTypeId: string,
	options: { activeOnly?: boolean } = {},
): Promise<LinkedLessonFormRow[]> {
	let query = client
		.from('lesson_type_lesson_forms')
		.select('is_active, lesson_forms!inner(*)')
		.eq('lesson_type_id', lessonTypeId);
	if (options.activeOnly !== false) {
		query = query.eq('is_active', true).eq('lesson_forms.is_active', true);
	}
	const { data } = await query;
	const rows: LinkedLessonFormRow[] = [];
	for (const row of (data ?? []) as LinkJoinRow[]) {
		const form = firstForm(row.lesson_forms);
		if (!form) continue;
		rows.push({ ...form, link_is_active: row.is_active });
	}
	return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export function deriveLessonFormPolicies(
	paymentMode: LessonFormRow['payment_mode'],
	eventMode: LessonFormRow['event_mode'],
): {
	empty_class_policy: LessonFormRow['empty_class_policy'];
	signup_policy: LessonFormRow['signup_policy'];
} {
	if (paymentMode === 'one_off' && eventMode === 'fixed_series') {
		return { empty_class_policy: 'keep', signup_policy: 'join_class' };
	}
	return { empty_class_policy: 'close', signup_policy: 'staff_assigned' };
}
