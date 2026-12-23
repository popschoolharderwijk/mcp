import type { SupabaseClient } from '@supabase/supabase-js';
import { buildOptionsCountMap } from '@/lib/lesson-types/lessonTypesPageMappers';

export interface LessonTypeListItem {
	id: string;
	name: string;
	description: string | null;
	icon: string;
	color: string;
	cost_center: string | null;
	is_active: boolean;
	created_at: string;
	updated_at: string;
	lesson_forms_count?: number;
}

export async function fetchLessonTypesWithLessonFormCounts(
	client: SupabaseClient,
): Promise<{ lessonTypes: LessonTypeListItem[]; error: string | null }> {
	const { data, error } = await client.from('lesson_types').select('*').order('name', { ascending: true });
	if (error) {
		return { lessonTypes: [], error: error.message };
	}

	const types = data ?? [];
	if (!types.length) {
		return { lessonTypes: [], error: null };
	}

	const { data: lessonFormRows, error: lessonFormsError } = await client
		.from('lesson_type_lesson_forms')
		.select('lesson_type_id')
		.in(
			'lesson_type_id',
			types.map((type) => type.id),
		);
	if (lessonFormsError) {
		return { lessonTypes: [], error: lessonFormsError.message };
	}

	const countMap = buildOptionsCountMap(lessonFormRows ?? []);
	return {
		lessonTypes: types.map((type) => ({
			...type,
			lesson_forms_count: countMap.get(type.id) ?? 0,
		})),
		error: null,
	};
}

export function translateLessonTypeDeleteError(message: string): string {
	if (message.includes('Cannot delete lesson type')) {
		return 'Kan lestype niet verwijderen: er zijn bestaande overeenkomsten die dit lestype gebruiken';
	}
	return message;
}
