import { describe, expect, it } from 'bun:test';
import {
	buildLessonTypePayload,
	getLessonTypeFormValidationError,
} from '../../../src/pages/lesson-type-info/validateLessonTypeForm';
import type { LessonTypeFormState } from '../../../src/types/lesson-agreements';

const validForm: LessonTypeFormState = {
	name: 'Piano',
	description: 'Individuele pianolessen',
	icon: 'piano',
	color: '#FF5733',
	cost_center: 'CC-01',
	is_active: true,
};

describe('getLessonTypeFormValidationError', () => {
	it('returns null for a valid lesson type form', () => {
		expect(getLessonTypeFormValidationError(validForm)).toBe(null);
	});

	it('requires a name', () => {
		expect(getLessonTypeFormValidationError({ ...validForm, name: '   ' })).toBe('Naam is verplicht');
	});

	it('requires an icon', () => {
		expect(getLessonTypeFormValidationError({ ...validForm, icon: '' })).toBe('Icoon is verplicht');
	});

	it('requires a color', () => {
		expect(getLessonTypeFormValidationError({ ...validForm, color: '' })).toBe('Kleur is verplicht');
	});

	it('requires a valid hex color', () => {
		expect(getLessonTypeFormValidationError({ ...validForm, color: 'red' })).toBe(
			'Kleur moet een hex code zijn (bijv. #FF5733)',
		);
	});
});

describe('buildLessonTypePayload', () => {
	it('trims text fields and maps empty optional fields to null', () => {
		expect(
			buildLessonTypePayload({
				...validForm,
				name: '  Piano  ',
				description: '  ',
				cost_center: '  ',
			}),
		).toEqual({
			name: 'Piano',
			description: null,
			icon: 'piano',
			color: '#FF5733',
			cost_center: null,
			is_active: true,
		});
	});
});
