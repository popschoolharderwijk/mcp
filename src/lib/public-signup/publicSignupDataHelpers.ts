import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { fetchLinkedLessonForms } from '@/lib/lesson-forms/linkedLessonFormsHelpers';
import type {
	JoinableClassOption,
	LessonType,
	PublicSignupLessonForm,
	PublicSignupLessonFormOption,
} from '@/pages/public-signup/types';

type PublicSignupClient = SupabaseClient<Database>;

export async function fetchPublicSignupLessonTypes(supabase: PublicSignupClient): Promise<LessonType[]> {
	const { data } = await supabase
		.from('lesson_types')
		.select('id, name, icon, color')
		.eq('is_active', true)
		.order('name');
	return data ?? [];
}

export async function fetchPublicSignupLessonForms(
	supabase: PublicSignupClient,
	lessonTypeId: string,
): Promise<PublicSignupLessonForm[]> {
	return fetchLinkedLessonForms(supabase, lessonTypeId);
}

export async function fetchPublicSignupLessonFormOptions(
	supabase: PublicSignupClient,
	lessonFormId: string,
): Promise<PublicSignupLessonFormOption[]> {
	const { data } = await supabase
		.from('lesson_form_options')
		.select('id, duration_minutes, frequency, price_youth_cents, price_adult_cents')
		.eq('lesson_form_id', lessonFormId)
		.order('duration_minutes')
		.order('frequency');
	return data ?? [];
}

function mapJoinableClassRow(
	row: Database['public']['Functions']['get_public_signup_joinable_classes']['Returns'][number],
): JoinableClassOption {
	return {
		id: row.id,
		teacher_name: row.teacher_name || null,
		day_of_week: row.day_of_week,
		start_time: row.start_time,
		duration_minutes: row.duration_minutes,
		frequency: row.frequency,
		price_youth_cents: row.price_youth_cents,
		price_adult_cents: row.price_adult_cents,
		min_age: row.min_age ?? null,
		max_age: row.max_age ?? null,
		seats_left: row.seats_left,
		start_date: row.start_date,
	};
}

/** Joinable keep-policy classes for public signup via get_public_signup_joinable_classes. */
export async function fetchPublicSignupJoinableClasses(
	supabase: PublicSignupClient,
	lessonTypeId: string,
	lessonFormId: string,
	dateOfBirth: string,
): Promise<JoinableClassOption[]> {
	const { data, error } = await supabase.rpc('get_public_signup_joinable_classes', {
		p_lesson_type_id: lessonTypeId,
		p_lesson_form_id: lessonFormId,
		p_date_of_birth: dateOfBirth,
	});
	if (error || !data) return [];
	return data.map(mapJoinableClassRow);
}
