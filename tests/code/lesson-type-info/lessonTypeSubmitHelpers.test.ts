import { describe, expect, it } from 'bun:test';
import {
	resolveLessonTypeCanSubmit,
	resolveLessonTypeSaveMode,
} from '../../../src/pages/lesson-type-info/lessonTypeSubmitHelpers';
import type { LessonTypeFormState, LessonTypeRow } from '../../../src/types/lesson-agreements';

const lessonType = { id: 'lt-1' } as LessonTypeRow;

const form: LessonTypeFormState = {
	name: 'Piano',
	description: '',
	icon: 'piano',
	color: '#FF5733',
	cost_center: '',
	is_active: true,
};

describe('resolveLessonTypeSaveMode', () => {
	it('returns update mode in edit mode with lesson type', () => {
		expect(resolveLessonTypeSaveMode(true, lessonType)).toEqual({ kind: 'update', lessonTypeId: 'lt-1' });
	});

	it('returns create mode in create mode', () => {
		expect(resolveLessonTypeSaveMode(false, null)).toEqual({ kind: 'create' });
	});

	it('returns null in edit mode without lesson type', () => {
		expect(resolveLessonTypeSaveMode(true, null)).toBeNull();
	});
});

describe('resolveLessonTypeCanSubmit', () => {
	it('returns true when form is complete and not saving', () => {
		expect(resolveLessonTypeCanSubmit(form, false)).toBe(true);
	});

	it('returns false when saving', () => {
		expect(resolveLessonTypeCanSubmit(form, true)).toBe(false);
	});

	it('returns false when required fields are missing', () => {
		expect(resolveLessonTypeCanSubmit({ ...form, name: '' }, false)).toBe(false);
	});
});
