import { describe, expect, it } from 'bun:test';
import {
	resolveScheduleTrialDialogLessonTypeId,
	resolveTrialDialogOfferingOptionId,
} from '../../../src/lib/trial-lessons/scheduleTrialLessonDialogHelpers';

describe('resolveTrialDialogOfferingOptionId', () => {
	it('keeps the signup option only when the lesson type is unchanged', () => {
		expect(
			resolveTrialDialogOfferingOptionId({ lesson_type_id: 'lt-1', offering_option_id: 'opt-1' }, 'lt-1'),
		).toBe('opt-1');
		expect(
			resolveTrialDialogOfferingOptionId({ lesson_type_id: 'lt-1', offering_option_id: 'opt-1' }, 'lt-2'),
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
