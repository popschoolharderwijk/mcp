import { dateOfBirthMatchesAudience } from '../../../src/lib/signup/audienceAgeHelpers.ts';
import type { OfferingSignupRow } from './types.ts';
import { bad } from './validation.ts';

export function validateActiveLessonType(lessonType: { is_active: boolean } | null | undefined): Response | null {
	if (!lessonType?.is_active) return bad('Lestype niet beschikbaar', 404);
	return null;
}

export function validateActiveOffering(
	offering: OfferingSignupRow | null | undefined,
	lessonTypeId: string,
): Response | null {
	if (!offering?.is_active || offering.lesson_type_id !== lessonTypeId) {
		return bad('Aanbod niet beschikbaar', 404);
	}
	return null;
}

export function validateOfferingAge(
	dateOfBirth: string,
	offering: Pick<OfferingSignupRow, 'min_age' | 'max_age'>,
	today: string,
): Response | null {
	if (!dateOfBirthMatchesAudience(dateOfBirth, offering.min_age, offering.max_age, today)) {
		return bad('Leeftijd valt buiten dit aanbod', 400);
	}
	return null;
}

export function validateOfferingOptionForSignup(
	option: { id: string; offering_id: string } | null | undefined,
	offeringId: string,
): Response | null {
	if (!option || option.offering_id !== offeringId) return bad('Optie niet beschikbaar', 404);
	return null;
}

export function resolveSignupSelectionRules(input: {
	signupPolicy: OfferingSignupRow['signup_policy'];
	offeringOptionId: string | null;
	scheduledClassId: string | null;
}): Response | null {
	if (input.signupPolicy === 'staff_assigned') {
		if (input.scheduledClassId) return bad('Klas kiezen is niet mogelijk voor dit aanbod', 400);
		if (!input.offeringOptionId) return bad('Optie is verplicht', 400);
		return null;
	}
	if (input.offeringOptionId && !input.scheduledClassId) {
		return bad('Optie kiezen is niet mogelijk voor dit aanbod', 400);
	}
	return null;
}

export function isJoinableClassId(joinable: ReadonlyArray<{ id: string }>, scheduledClassId: string): boolean {
	return joinable.some((row) => row.id === scheduledClassId);
}
