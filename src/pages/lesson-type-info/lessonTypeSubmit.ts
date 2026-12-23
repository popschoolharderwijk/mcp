import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { resolveLessonTypeSaveMode } from '@/pages/lesson-type-info/lessonTypeSubmitHelpers';
import { buildLessonTypePayload } from '@/pages/lesson-type-info/validateLessonTypeForm';
import type { LessonTypeFormState, LessonTypeRow } from '@/types/lesson-agreements';

async function updateExistingLessonTypeRecord(
	lessonTypeId: string,
	typePayload: ReturnType<typeof buildLessonTypePayload>,
): Promise<{ ok: true; lessonTypeId: string } | { ok: false }> {
	const { error } = await supabase.from('lesson_types').update(typePayload).eq('id', lessonTypeId);
	if (error) {
		toast.error('Fout bij bijwerken lestype', { description: error.message });
		return { ok: false };
	}
	return { ok: true, lessonTypeId };
}

async function insertNewLessonTypeRecord(
	typePayload: ReturnType<typeof buildLessonTypePayload>,
): Promise<{ ok: true; lessonTypeId: string } | { ok: false }> {
	const { data: inserted, error } = await supabase.from('lesson_types').insert(typePayload).select('id').single();
	if (error) {
		toast.error('Fout bij aanmaken lestype', { description: error.message });
		return { ok: false };
	}
	return { ok: true, lessonTypeId: inserted?.id ?? '' };
}

export async function persistLessonType(params: {
	isEditMode: boolean;
	lessonType: LessonTypeRow | null;
	form: LessonTypeFormState;
}): Promise<{ ok: true; lessonTypeId: string } | { ok: false }> {
	const saveMode = resolveLessonTypeSaveMode(params.isEditMode, params.lessonType);
	if (!saveMode) return { ok: false };

	const typePayload = buildLessonTypePayload(params.form);
	if (saveMode.kind === 'update') {
		return updateExistingLessonTypeRecord(saveMode.lessonTypeId, typePayload);
	}
	return insertNewLessonTypeRecord(typePayload);
}
