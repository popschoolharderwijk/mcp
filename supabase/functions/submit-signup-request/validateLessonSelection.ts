import type { SupabaseClient } from '@supabase/supabase-js';
import type { OfferingSignupRow, SignupRequest } from './types.ts';
import {
	isJoinableClassId,
	resolveSignupSelectionRules,
	validateActiveLessonType,
	validateActiveOffering,
	validateOfferingAge,
	validateOfferingOptionForSignup,
} from './validateLessonSelectionHelpers.ts';
import { bad } from './validation.ts';

type ValidatedSignupSelection = {
	ok: true;
	offeringOptionId: string | null;
	scheduledClassId: string | null;
};

async function loadJoinableClasses(
	supabase: SupabaseClient,
	offeringId: string,
	dateOfBirth: string,
): Promise<{ id: string }[]> {
	const { data, error } = await supabase.rpc('get_public_signup_joinable_classes', {
		p_offering_id: offeringId,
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

	const { data: offering } = await supabase
		.from('offerings')
		.select('id, lesson_type_id, is_active, signup_policy, min_age, max_age')
		.eq('id', body.offering_id)
		.single();

	const offeringRow = offering as OfferingSignupRow | null;
	const offeringError = validateActiveOffering(offeringRow, body.lesson_type_id);
	if (offeringError) return { ok: false, response: offeringError };

	const today = new Date().toISOString().slice(0, 10);
	const ageError = validateOfferingAge(body.date_of_birth, offeringRow as OfferingSignupRow, today);
	if (ageError) return { ok: false, response: ageError };

	const scheduledClassId = body.scheduled_class_id?.trim() || null;
	let offeringOptionId = body.offering_option_id?.trim() || null;

	const selectionError = resolveSignupSelectionRules({
		signupPolicy: (offeringRow as OfferingSignupRow).signup_policy,
		offeringOptionId,
		scheduledClassId,
	});
	if (selectionError) return { ok: false, response: selectionError };

	if (scheduledClassId) {
		const joinable = await loadJoinableClasses(supabase, body.offering_id, body.date_of_birth);
		if (!isJoinableClassId(joinable, scheduledClassId)) {
			return { ok: false, response: bad('Klas niet beschikbaar', 404) };
		}
		const { data: scheduledClass } = await supabase
			.from('scheduled_classes')
			.select('id, offering_id, offering_option_id')
			.eq('id', scheduledClassId)
			.maybeSingle();
		if (!scheduledClass || scheduledClass.offering_id !== body.offering_id) {
			return { ok: false, response: bad('Klas niet beschikbaar', 404) };
		}
		offeringOptionId = scheduledClass.offering_option_id;
	}

	if (offeringOptionId) {
		const { data: option } = await supabase
			.from('offering_options')
			.select('id, offering_id')
			.eq('id', offeringOptionId)
			.single();
		const optionError = validateOfferingOptionForSignup(option, body.offering_id);
		if (optionError) return { ok: false, response: optionError };
	}

	return { ok: true, offeringOptionId, scheduledClassId };
}
