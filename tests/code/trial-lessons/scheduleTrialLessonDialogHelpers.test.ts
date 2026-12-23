import { describe, expect, it } from 'bun:test';
import {
	resolveScheduleTrialDialogLessonTypeId,
	resolveTrialDialogLessonFormOptionId,
} from '../../../src/lib/trial-lessons/scheduleTrialLessonDialogHelpers';

describe('resolveTrialDialogLessonFormOptionId', () => {
	it('keeps the signup option only when the lesson type is unchanged', () => {
		expect(
			resolveTrialDialogLessonFormOptionId({ lesson_type_id: 'lt-1', lesson_form_option_id: 'opt-1' }, 'lt-1'),
		).toBe('opt-1');
		expect(
			resolveTrialDialogLessonFormOptionId({ lesson_type_id: 'lt-1', lesson_form_option_id: 'opt-1' }, 'lt-2'),
		).toBeNull();
	});
});

describe('resolveScheduleTrialDialogLessonTypeId', () => {
	it('prefers the form lesson type over the signup request', () => {
		expect(resolveScheduleTrialDialogLessonTypeId('form-lt', { lesson_type_id: 'signup-lt' })).toBe('form-lt');
		expect(resolveScheduleTrialDialogLessonTypeId(null, { lesson_type_id: 'signup-lt' })).toBe('signup-lt');
		expect(resolveScheduleTrialDialogLessonTypeId(null, null)).toBeNull();
	});
});
