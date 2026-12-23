import type { SupabaseClient } from '@supabase/supabase-js';
import type { LessonFormSignupRow, SignupRequest } from './types.ts';
import {
	resolveSignupSelectionRules,
	validateActiveLessonForm,
	validateActiveLessonType,
	validateLessonFormAge,
	validateLessonFormOptionForSignup,
} from './validateLessonSelectionHelpers.ts';
import { bad } from './validation.ts';

type ValidatedSignupSelection = {
	ok: true;
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
};

async function loadJoinableClasses(
	supabase: SupabaseClient,
	lessonTypeId: string,
	lessonFormId: string,
	dateOfBirth: string,
): Promise<{ id: string }[]> {
	const { data, error } = await supabase.rpc('get_public_signup_joinable_classes', {
		p_lesson_type_id: lessonTypeId,
		p_lesson_form_id: lessonFormId,
		p_date_of_birth: dateOfBirth,
	});
	if (error) {
		console.error('joinable classes lookup', error);
		return [];
	}
	return (data ?? []) as { id: string }[];
}

export async function validateLessonSelection(
	supabase: SupabaseClient,
	body: SignupRequest,
): Promise<ValidatedSignupSelection | { ok: false; response: Response }> {
	const { data: lessonType } = await supabase
		.from('lesson_types')
		.select('id, is_active')
		.eq('id', body.lesson_type_id)
		.single();

	const lessonTypeError = validateActiveLessonType(lessonType);
	if (lessonTypeError) return { ok: false, response: lessonTypeError };

	const [{ data: offering }, { data: link }] = await Promise.all([
		supabase
			.from('lesson_forms')
			.select('id, is_active, signup_policy, min_age, max_age')
			.eq('id', body.lesson_form_id)
			.single(),
		supabase
			.from('lesson_type_lesson_forms')
			.select('is_active')
			.eq('lesson_type_id', body.lesson_type_id)
			.eq('lesson_form_id', body.lesson_form_id)
			.maybeSingle(),
	]);

	const offeringRow = offering as LessonFormSignupRow | null;
	const offeringError = validateActiveLessonForm(offeringRow, link);
	if (offeringError) return { ok: false, response: offeringError };

	const today = new Date().toISOString().slice(0, 10);
	const ageError = validateLessonFormAge(body.date_of_birth, offeringRow as LessonFormSignupRow, today);
	if (ageError) return { ok: false, response: ageError };

	const scheduledClassId = body.scheduled_class_id?.trim() || null;
	let lessonFormOptionId = body.lesson_form_option_id?.trim() || null;

	const selectionError = resolveSignupSelectionRules({
		signupPolicy: (offeringRow as LessonFormSignupRow).signup_policy,
		lessonFormOptionId,
		scheduledClassId,
	});
	if (selectionError) return { ok: false, response: selectionError };

	if (scheduledClassId) {
		const joinable = await loadJoinableClasses(
			supabase,
			body.lesson_type_id,
			body.lesson_form_id,
			body.date_of_birth,
		);
		if (!joinable.some((row) => row.id === scheduledClassId)) {
			return { ok: false, response: bad('Klas niet beschikbaar', 404) };
		}
		const { data: scheduledClass } = await supabase
			.from('scheduled_classes')
			.select('id, lesson_form_id, lesson_form_option_id')
			.eq('id', scheduledClassId)
			.maybeSingle();
		if (!scheduledClass || scheduledClass.lesson_form_id !== body.lesson_form_id) {
			return { ok: false, response: bad('Klas niet beschikbaar', 404) };
		}
		lessonFormOptionId = scheduledClass.lesson_form_option_id;
	}

	if (lessonFormOptionId) {
		const { data: option } = await supabase
			.from('lesson_form_options')
			.select('id, lesson_form_id')
			.eq('id', lessonFormOptionId)
			.single();
		const optionError = validateLessonFormOptionForSignup(option, body.lesson_form_id);
		if (optionError) return { ok: false, response: optionError };
	}

	return { ok: true, lessonFormOptionId, scheduledClassId };
}
