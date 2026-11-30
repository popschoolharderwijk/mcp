import { describe, expect, it } from 'bun:test';
import { trialLessonMatchesStatusFilter } from '../../../src/lib/trial-lessons/statusLabels';
import {
	buildTrialLessonConvertSearchParams,
	buildTrialLessonDetailSearchParams,
	findTrialLessonById,
	listTrialLessonDialogActions,
	parseTrialLessonDetailId,
	TRIAL_LESSON_DETAIL_PARAM,
} from '../../../src/lib/trial-lessons/trialLessonsPageHelpers';

describe('listTrialLessonDialogActions', () => {
	it('returns no actions when status is missing', () => {
		expect(listTrialLessonDialogActions(null)).toEqual([]);
	});

	it('lists cancel then given for scheduled trials', () => {
		expect(listTrialLessonDialogActions('scheduled').map((action) => action.id)).toEqual(['cancel', 'given']);
	});

	it('lists cancel only for given trials', () => {
		expect(listTrialLessonDialogActions('given').map((action) => action.id)).toEqual(['cancel']);
	});

	it('lists cancel, given, then agreement for agreement_requested trials', () => {
		expect(listTrialLessonDialogActions('agreement_requested').map((action) => action.id)).toEqual([
			'cancel',
			'given',
			'agreement',
		]);
	});

	it('lists cancel then given for agreement_declined and agreement_created', () => {
		expect(listTrialLessonDialogActions('agreement_declined').map((action) => action.id)).toEqual([
			'cancel',
			'given',
		]);
		expect(listTrialLessonDialogActions('agreement_created').map((action) => action.id)).toEqual([
			'cancel',
			'given',
		]);
	});

	it('lists given for cancelled trials', () => {
		expect(listTrialLessonDialogActions('cancelled').map((action) => action.id)).toEqual(['given']);
	});
});

describe('trialLessonMatchesStatusFilter', () => {
	it('keeps every status when no filter is selected', () => {
		expect(trialLessonMatchesStatusFilter('agreement_created', null)).toBe(true);
		expect(trialLessonMatchesStatusFilter('cancelled', null)).toBe(true);
	});

	it('treats open as scheduled, given, and agreement_requested', () => {
		expect(trialLessonMatchesStatusFilter('scheduled', 'open')).toBe(true);
		expect(trialLessonMatchesStatusFilter('given', 'open')).toBe(true);
		expect(trialLessonMatchesStatusFilter('agreement_requested', 'open')).toBe(true);
		expect(trialLessonMatchesStatusFilter('cancelled', 'open')).toBe(false);
		expect(trialLessonMatchesStatusFilter('agreement_declined', 'open')).toBe(false);
		expect(trialLessonMatchesStatusFilter('agreement_created', 'open')).toBe(false);
	});

	it('matches one status exactly', () => {
		expect(trialLessonMatchesStatusFilter('given', 'given')).toBe(true);
		expect(trialLessonMatchesStatusFilter('scheduled', 'given')).toBe(false);
	});
});

describe('buildTrialLessonConvertSearchParams', () => {
	it('includes option id when present', () => {
		expect(
			buildTrialLessonConvertSearchParams({
				fromTrial: 'trial-1',
				studentUserId: 'student-1',
				lessonTypeId: 'lesson-type-1',
				optionId: 'option-1',
			}).toString(),
		).toBe('fromTrial=trial-1&studentUserId=student-1&lessonTypeId=lesson-type-1&optionId=option-1');
	});

	it('omits option id when absent', () => {
		expect(
			buildTrialLessonConvertSearchParams({
				fromTrial: 'trial-1',
				studentUserId: 'student-1',
				lessonTypeId: 'lesson-type-1',
			}).toString(),
		).toBe('fromTrial=trial-1&studentUserId=student-1&lessonTypeId=lesson-type-1');
	});
});

describe('trial lesson detail URL params', () => {
	it('parses a non-empty trial id from search params', () => {
		expect(parseTrialLessonDetailId(new URLSearchParams(`${TRIAL_LESSON_DETAIL_PARAM}=trial-1`))).toBe('trial-1');
	});

	it('returns null for missing or blank trial ids', () => {
		expect(parseTrialLessonDetailId(new URLSearchParams())).toBeNull();
		expect(parseTrialLessonDetailId(new URLSearchParams(`${TRIAL_LESSON_DETAIL_PARAM}=`))).toBeNull();
		expect(parseTrialLessonDetailId(new URLSearchParams(`${TRIAL_LESSON_DETAIL_PARAM}=%20`))).toBeNull();
	});

	it('sets the trial param while preserving unrelated keys', () => {
		const current = new URLSearchParams('q=piano');
		expect(buildTrialLessonDetailSearchParams(current, 'trial-1').toString()).toBe('q=piano&trial=trial-1');
	});

	it('clears the trial param while preserving unrelated keys', () => {
		const current = new URLSearchParams('q=piano&trial=trial-1');
		expect(buildTrialLessonDetailSearchParams(current, null).toString()).toBe('q=piano');
	});

	it('finds a trial row by id and returns null when absent', () => {
		const rows = [{ id: 'trial-1' }, { id: 'trial-2' }];
		expect(findTrialLessonById(rows, 'trial-2')).toEqual({ id: 'trial-2' });
		expect(findTrialLessonById(rows, 'missing')).toBeNull();
		expect(findTrialLessonById(rows, null)).toBeNull();
	});
});
