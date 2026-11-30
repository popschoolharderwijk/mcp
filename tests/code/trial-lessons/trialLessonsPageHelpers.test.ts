import { describe, expect, it } from 'bun:test';
import { getTrialStatusTone, trialLessonMatchesStatusFilter } from '../../../src/lib/trial-lessons/statusLabels';
import {
	buildTrialLessonConvertSearchParams,
	buildTrialLessonDetailSearchParams,
	findTrialLessonById,
	listTrialLessonDialogActions,
	parseTrialLessonDetailId,
	showTrialAgreementButton,
	showTrialCancelButton,
	showTrialGivenButton,
	TRIAL_LESSON_DETAIL_PARAM,
} from '../../../src/lib/trial-lessons/trialLessonsPageHelpers';

describe('getTrialStatusTone', () => {
	it('marks agreement_requested as primary so staff action stands out', () => {
		expect(getTrialStatusTone('agreement_requested')).toBe('primary');
	});

	it('marks declined and cancelled as destructive', () => {
		expect(getTrialStatusTone('agreement_declined')).toBe('destructive');
		expect(getTrialStatusTone('cancelled')).toBe('destructive');
	});
});

describe('trial lesson action visibility', () => {
	it('shows given button only for scheduled trials', () => {
		expect(showTrialGivenButton('scheduled')).toBe(true);
		expect(showTrialGivenButton('given')).toBe(false);
	});

	it('shows agreement button only for agreement_requested trials', () => {
		expect(showTrialAgreementButton('agreement_requested')).toBe(true);
		expect(showTrialAgreementButton('scheduled')).toBe(false);
	});

	it('shows cancel button for scheduled and given trials', () => {
		expect(showTrialCancelButton('scheduled')).toBe(true);
		expect(showTrialCancelButton('given')).toBe(true);
		expect(showTrialCancelButton('agreement_requested')).toBe(false);
	});
});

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

	it('lists agreement only for agreement_requested trials', () => {
		expect(listTrialLessonDialogActions('agreement_requested').map((action) => action.id)).toEqual(['agreement']);
	});

	it('lists no actions for closed statuses', () => {
		expect(listTrialLessonDialogActions('cancelled')).toEqual([]);
		expect(listTrialLessonDialogActions('agreement_declined')).toEqual([]);
		expect(listTrialLessonDialogActions('agreement_created')).toEqual([]);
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
