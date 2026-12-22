import { describe, expect, it } from 'bun:test';
import {
	shouldDisableLessonTypeSubmit,
	updateLessonTypeFormActive,
	updateLessonTypeFormName,
} from '../../../src/lib/lesson-types/lessonTypeFormCardHelpers';

const baseForm = {
	name: 'Gitaar',
	description: '',
	icon: 'guitar',
	color: '#000000',
	cost_center: '',
	is_active: true,
};

describe('updateLessonTypeFormName', () => {
	it('updates the lesson type name', () => {
		expect(updateLessonTypeFormName(baseForm, 'Piano')).toEqual({ ...baseForm, name: 'Piano' });
	});
});

describe('updateLessonTypeFormActive', () => {
	it('updates the active flag', () => {
		expect(updateLessonTypeFormActive(baseForm, false)).toEqual({ ...baseForm, is_active: false });
	});
});

describe('shouldDisableLessonTypeSubmit', () => {
	it('disables submit when form is invalid or saving', () => {
		expect(shouldDisableLessonTypeSubmit(false, false)).toBe(true);
		expect(shouldDisableLessonTypeSubmit(true, true)).toBe(true);
	});

	it('enables submit when form is valid and not saving', () => {
		expect(shouldDisableLessonTypeSubmit(true, false)).toBe(false);
	});
});
