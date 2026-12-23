import { dateOfBirthMatchesAudience } from '../../../src/lib/signup/audienceAgeHelpers.ts';
import type { LessonFormSignupRow } from './types.ts';
import { bad } from './validation.ts';

export function validateActiveLessonType(lessonType: { is_active: boolean } | null | undefined): Response | null {
	if (!lessonType?.is_active) return bad('Lestype niet beschikbaar', 404);
	return null;
}

export function validateActiveLessonForm(
	offering: LessonFormSignupRow | null | undefined,
	link: { is_active: boolean } | null | undefined,
): Response | null {
	if (!offering?.is_active || !link?.is_active) {
		return bad('Lesvorm niet beschikbaar', 404);
	}
	return null;
}

export function validateLessonFormAge(
	dateOfBirth: string,
	offering: Pick<LessonFormSignupRow, 'min_age' | 'max_age'>,
	today: string,
): Response | null {
	if (!dateOfBirthMatchesAudience(dateOfBirth, offering.min_age, offering.max_age, today)) {
		return bad('Leeftijd valt buiten deze lesvorm', 400);
	}
	return null;
}

export function validateLessonFormOptionForSignup(
	option: { id: string; lesson_form_id: string } | null | undefined,
	lessonFormId: string,
): Response | null {
	if (!option || option.lesson_form_id !== lessonFormId) return bad('Optie niet beschikbaar', 404);
	return null;
}

export function resolveSignupSelectionRules(input: {
	signupPolicy: LessonFormSignupRow['signup_policy'];
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
}): Response | null {
	if (input.signupPolicy === 'staff_assigned') {
		if (input.scheduledClassId) return bad('Klas kiezen is niet mogelijk voor deze lesvorm', 400);
		if (!input.lessonFormOptionId) return bad('Optie is verplicht', 400);
		return null;
	}
	if (input.lessonFormOptionId && !input.scheduledClassId) {
		return bad('Optie kiezen is niet mogelijk voor deze lesvorm', 400);
	}
	return null;
}
