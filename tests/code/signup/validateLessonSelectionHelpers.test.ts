import { describe, expect, it } from 'bun:test';
import {
	isJoinableClassId,
	resolveSignupSelectionRules,
	validateActiveLessonType,
	validateActiveOffering,
	validateOfferingAge,
	validateOfferingOptionForSignup,
} from '../../../supabase/functions/submit-signup-request/validateLessonSelectionHelpers';

async function readError(response: Response): Promise<string> {
	const body = (await response.json()) as { error: string };
	return body.error;
}

const offering = {
	id: 'offering-1',
	lesson_type_id: 'lesson-1',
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

describe('validateActiveOffering', () => {
	it('returns null for an active offering on the requested lesson type', () => {
		expect(validateActiveOffering(offering, 'lesson-1')).toBeNull();
	});

	it('returns not found for inactive or mismatched offerings', async () => {
		const response = validateActiveOffering({ ...offering, lesson_type_id: 'lesson-2' }, 'lesson-1');
		expect(response?.status).toBe(404);
		expect(await readError(response as Response)).toBe('Aanbod niet beschikbaar');
	});
});

describe('validateOfferingAge', () => {
	it('returns null when the student age is inside the offering range', () => {
		expect(validateOfferingAge('2014-06-01', offering, '2026-06-01')).toBeNull();
	});

	it('rejects ages below the offering minimum', async () => {
		const response = validateOfferingAge('2022-06-01', offering, '2026-06-01');
		expect(response?.status).toBe(400);
		expect(await readError(response as Response)).toBe('Leeftijd valt buiten dit aanbod');
	});
});

describe('validateOfferingOptionForSignup', () => {
	it('returns null when the option belongs to the offering', () => {
		expect(validateOfferingOptionForSignup({ id: 'opt-1', offering_id: 'offering-1' }, 'offering-1')).toBeNull();
	});

	it('returns not found for mismatched options', async () => {
		const response = validateOfferingOptionForSignup({ id: 'opt-1', offering_id: 'offering-2' }, 'offering-1');
		expect(response?.status).toBe(404);
		expect(await readError(response as Response)).toBe('Optie niet beschikbaar');
	});
});

describe('resolveSignupSelectionRules', () => {
	it('requires an option and forbids a class for staff-assigned offerings', async () => {
		const classResponse = resolveSignupSelectionRules({
			signupPolicy: 'staff_assigned',
			offeringOptionId: 'opt-1',
			scheduledClassId: 'class-1',
		});
		expect(await readError(classResponse as Response)).toBe('Klas kiezen is niet mogelijk voor dit aanbod');

		const optionResponse = resolveSignupSelectionRules({
			signupPolicy: 'staff_assigned',
			offeringOptionId: null,
			scheduledClassId: null,
		});
		expect(await readError(optionResponse as Response)).toBe('Optie is verplicht');
	});

	it('allows a class and forbids a bare option for join-class offerings', async () => {
		expect(
			resolveSignupSelectionRules({
				signupPolicy: 'join_class',
				offeringOptionId: null,
				scheduledClassId: 'class-1',
			}),
		).toBeNull();

		const response = resolveSignupSelectionRules({
			signupPolicy: 'join_class',
			offeringOptionId: 'opt-1',
			scheduledClassId: null,
		});
		expect(await readError(response as Response)).toBe('Optie kiezen is niet mogelijk voor dit aanbod');
	});

	it('allows a join-class waitlist without a class or option', () => {
		expect(
			resolveSignupSelectionRules({
				signupPolicy: 'join_class',
				offeringOptionId: null,
				scheduledClassId: null,
			}),
		).toBeNull();
	});
});

describe('isJoinableClassId', () => {
	it('returns true only when the class id is in the joinable list', () => {
		expect(isJoinableClassId([{ id: 'class-1' }], 'class-1')).toBe(true);
		expect(isJoinableClassId([{ id: 'class-1' }], 'class-2')).toBe(false);
	});
});
