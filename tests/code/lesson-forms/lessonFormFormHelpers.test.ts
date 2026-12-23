import { describe, expect, it } from 'bun:test';
import {
	buildLessonFormPersistPayload,
	validateLessonFormForm,
} from '../../../src/lib/lesson-forms/lessonFormFormHelpers';
import { deriveLessonFormPolicies } from '../../../src/lib/lesson-forms/linkedLessonFormsHelpers';
import { emptyOfferingForm } from '../../../src/pages/lesson-type-info/types';

const validForm = {
	...emptyOfferingForm,
	name: 'Privé',
};

describe('validateLessonFormForm', () => {
	it('returns null for a valid lesson form', () => {
		expect(validateLessonFormForm(validForm)).toBe(null);
	});

	it('requires a name', () => {
		expect(validateLessonFormForm({ ...validForm, name: '  ' })).toBe('Vul een naam in');
	});

	it('rejects a minimum participant count above the maximum', () => {
		expect(validateLessonFormForm({ ...validForm, min_participants: '4', max_participants: '2' })).toBe(
			'Minimum mag niet groter zijn dan maximum',
		);
	});

	it('requires a series length for a fixed series', () => {
		expect(validateLessonFormForm({ ...validForm, event_mode: 'fixed_series', series_lesson_count: '' })).toBe(
			'Vul het aantal lessen in de reeks in',
		);
	});
});

describe('deriveLessonFormPolicies', () => {
	it('keeps the class open and lets the student join for a one-off fixed series', () => {
		expect(deriveLessonFormPolicies('one_off', 'fixed_series')).toEqual({
			empty_class_policy: 'keep',
			signup_policy: 'join_class',
		});
	});

	it('closes the class and assigns staff for a subscription form', () => {
		expect(deriveLessonFormPolicies('subscription', 'recurring')).toEqual({
			empty_class_policy: 'close',
			signup_policy: 'staff_assigned',
		});
	});
});

describe('buildLessonFormPersistPayload', () => {
	it('derives keep and join_class for a one-off fixed series and stores parsed ages', () => {
		expect(
			buildLessonFormPersistPayload({
				...validForm,
				name: '  Klankenpaleis tot 4 jaar  ',
				payment_mode: 'one_off',
				event_mode: 'fixed_series',
				series_lesson_count: '8',
				min_age: '0,5',
				max_age: '4',
			}),
		).toEqual({
			name: 'Klankenpaleis tot 4 jaar',
			payment_mode: 'one_off',
			min_participants: 1,
			max_participants: 1,
			event_mode: 'fixed_series',
			series_lesson_count: 8,
			empty_class_policy: 'keep',
			signup_policy: 'join_class',
			min_age: 0.5,
			max_age: 4,
			is_active: true,
		});
	});
});
