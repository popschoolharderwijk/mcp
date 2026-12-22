import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
	buildOfferingOptionRowPayload,
	collectRemovedLessonTypeOptionIds,
	resolveLessonTypeSaveMode,
} from '@/pages/lesson-type-info/lessonTypeSubmitHelpers';
import type { OptionRowWithKey } from '@/pages/lesson-type-info/types';
import { optionSort } from '@/pages/lesson-type-info/utils';
import { buildLessonTypePayload } from '@/pages/lesson-type-info/validateLessonTypeForm';
import type { LessonTypeFormState, LessonTypeRow, OfferingOptionRow } from '@/types/lesson-agreements';

async function ensureDefaultOffering(lessonTypeId: string): Promise<string> {
	const { data: existing } = await supabase
		.from('offerings')
		.select('id')
		.eq('lesson_type_id', lessonTypeId)
		.eq('name', '1-op-1')
		.maybeSingle();
	if (existing?.id) return existing.id;
	return insertDefaultOffering(lessonTypeId);
}

async function insertDefaultOffering(lessonTypeId: string): Promise<string> {
	const { data: inserted, error } = await supabase
		.from('offerings')
		.insert({
			lesson_type_id: lessonTypeId,
			name: '1-op-1',
			payment_mode: 'subscription',
			min_participants: 1,
			max_participants: 1,
			event_mode: 'recurring',
			series_lesson_count: null,
			empty_class_policy: 'close',
			signup_policy: 'staff_assigned',
			is_active: true,
		})
		.select('id')
		.single();
	const insertedId = insertedOfferingId(inserted);
	if (insertedId) return insertedId;
	throw new Error(offeringInsertFailureMessage(error));
}

function insertedOfferingId(inserted: { id: string } | null): string | null {
	if (!inserted) return null;
	return inserted.id;
}

function offeringInsertFailureMessage(error: { message?: string } | null): string {
	if (!error) return 'Aanbod kon niet worden aangemaakt';
	if (!error.message) return 'Aanbod kon niet worden aangemaakt';
	return error.message;
}

async function syncLessonTypeOptions(offeringId: string, optionsForm: OptionRowWithKey[]): Promise<void> {
	const sorted = optionsForm.toSorted(optionSort);
	for (const option of sorted) {
		const payload = buildOfferingOptionRowPayload(option);

		if (option.id) {
			await supabase.from('offering_options').update(payload).eq('id', option.id);
			continue;
		}

		await supabase.from('offering_options').insert({ offering_id: offeringId, ...payload });
	}
}

async function deleteRemovedLessonTypeOptions(
	options: OfferingOptionRow[],
	optionsForm: OptionRowWithKey[],
): Promise<void> {
	const toDelete = collectRemovedLessonTypeOptionIds(options, optionsForm);
	for (const optionId of toDelete) {
		await supabase.from('offering_options').delete().eq('id', optionId);
	}
}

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

async function saveLessonTypeRecord(
	isEditMode: boolean,
	lessonType: LessonTypeRow | null,
	form: LessonTypeFormState,
): Promise<{ ok: true; lessonTypeId: string } | { ok: false }> {
	const saveMode = resolveLessonTypeSaveMode(isEditMode, lessonType);
	if (!saveMode) return { ok: false };

	const typePayload = buildLessonTypePayload(form);
	if (saveMode.kind === 'update') {
		return updateExistingLessonTypeRecord(saveMode.lessonTypeId, typePayload);
	}
	return insertNewLessonTypeRecord(typePayload);
}

async function deleteRemovedOptionsIfEditing(params: {
	isEditMode: boolean;
	lessonType: LessonTypeRow | null;
	options: OfferingOptionRow[];
	optionsForm: OptionRowWithKey[];
}): Promise<void> {
	if (!params.isEditMode) return;
	if (!params.lessonType) return;
	await deleteRemovedLessonTypeOptions(params.options, params.optionsForm);
}

export async function persistLessonTypeWithOptions(params: {
	isEditMode: boolean;
	lessonType: LessonTypeRow | null;
	form: LessonTypeFormState;
	options: OfferingOptionRow[];
	optionsForm: OptionRowWithKey[];
	offeringId: string | null;
}): Promise<{ ok: true; lessonTypeId: string } | { ok: false }> {
	const saveResult = await saveLessonTypeRecord(params.isEditMode, params.lessonType, params.form);
	if (!saveResult.ok) return saveResult;

	await deleteRemovedOptionsIfEditing(params);

	const offeringId = params.offeringId ?? (await ensureDefaultOffering(saveResult.lessonTypeId));
	await syncLessonTypeOptions(offeringId, params.optionsForm);
	return saveResult;
}
