import { describe, expect, it } from 'bun:test';
import {
	resolveSignupSelectionRules,
	validateActiveLessonForm,
	validateActiveLessonType,
	validateLessonFormAge,
	validateLessonFormOptionForSignup,
} from '../../../supabase/functions/submit-signup-request/validateLessonSelectionHelpers';

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

const offering = {
	id: 'offering-1',
	is_active: true,
	signup_policy: 'join_class' as const,
	min_age: 8,
	max_age: 18,
};

describe('validateActiveLessonType', () => {
	it('returns null for active lesson types', () => {
		expect(validateActiveLessonType({ is_active: true })).toBeNull();
	});

	it('returns not found for inactive lesson types', async () => {
		const response = validateActiveLessonType({ is_active: false });
		expect(response?.status).toBe(404);
		expect(await readError(response as Response)).toBe('Lestype niet beschikbaar');
	});
});

describe('validateActiveLessonForm', () => {
	it('returns null for an active form linked to the requested lesson type', () => {
		expect(validateActiveLessonForm(offering, { is_active: true })).toBeNull();
	});

	it('returns not found for inactive or unlinked forms', async () => {
		const response = validateActiveLessonForm(offering, { is_active: false });
		expect(response?.status).toBe(404);
		expect(await readError(response as Response)).toBe('Lesvorm niet beschikbaar');
	});
});

describe('validateLessonFormAge', () => {
	it('returns null when the student age is inside the offering range', () => {
		expect(validateLessonFormAge('2014-06-01', offering, '2026-06-01')).toBeNull();
	});

	it('rejects ages below the offering minimum', async () => {
		const response = validateLessonFormAge('2022-06-01', offering, '2026-06-01');
		expect(response?.status).toBe(400);
		expect(await readError(response as Response)).toBe('Leeftijd valt buiten deze lesvorm');
	});
});

describe('validateLessonFormOptionForSignup', () => {
	it('returns null when the option belongs to the offering', () => {
		expect(
			validateLessonFormOptionForSignup({ id: 'opt-1', lesson_form_id: 'offering-1' }, 'offering-1'),
		).toBeNull();
	});

	it('returns not found for mismatched options', async () => {
		const response = validateLessonFormOptionForSignup({ id: 'opt-1', lesson_form_id: 'offering-2' }, 'offering-1');
		expect(response?.status).toBe(404);
		expect(await readError(response as Response)).toBe('Optie niet beschikbaar');
	});
});

describe('resolveSignupSelectionRules', () => {
	it('requires an option and forbids a class for staff-assigned offerings', async () => {
		const classResponse = resolveSignupSelectionRules({
			signupPolicy: 'staff_assigned',
			lessonFormOptionId: 'opt-1',
			scheduledClassId: 'class-1',
		});
		expect(await readError(classResponse as Response)).toBe('Klas kiezen is niet mogelijk voor deze lesvorm');

		const optionResponse = resolveSignupSelectionRules({
			signupPolicy: 'staff_assigned',
			lessonFormOptionId: null,
			scheduledClassId: null,
		});
		expect(await readError(optionResponse as Response)).toBe('Optie is verplicht');
	});

	it('allows a class and forbids a bare option for join-class offerings', async () => {
		expect(
			resolveSignupSelectionRules({
				signupPolicy: 'join_class',
				lessonFormOptionId: null,
				scheduledClassId: 'class-1',
			}),
		).toBeNull();

		const response = resolveSignupSelectionRules({
			signupPolicy: 'join_class',
			lessonFormOptionId: 'opt-1',
			scheduledClassId: null,
		});
		expect(await readError(response as Response)).toBe('Optie kiezen is niet mogelijk voor deze lesvorm');
	});

	it('allows a join-class waitlist without a class or option', () => {
		expect(
			resolveSignupSelectionRules({
				signupPolicy: 'join_class',
				lessonFormOptionId: null,
				scheduledClassId: null,
			}),
		).toBeNull();
	});
});
