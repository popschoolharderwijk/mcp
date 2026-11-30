import { describe, expect, it } from 'bun:test';
import type { Enums } from '../../../src/integrations/supabase/types';
import { applyTrialDecisionToList, resolveLatestTrial } from '../../../src/lib/trial-lessons/myTrialHelpers';

type TrialLessonStatus = Enums<'trial_lesson_status'>;

const trial: { id: string; status: TrialLessonStatus; scheduled_date: string; scheduled_start_time: string } = {
	id: 'trial-1',
	status: 'scheduled',
	scheduled_date: '2026-09-07',
	scheduled_start_time: '14:00:00',
};

describe('applyTrialDecisionToList', () => {
	it('updates matching trial status to agreement_requested on confirm', () => {
		expect(applyTrialDecisionToList([trial], 'trial-1', 'confirm').map((row) => row.status)).toEqual([
			'agreement_requested',
		]);
	});

	it('updates matching trial status to agreement_declined on decline', () => {
		expect(applyTrialDecisionToList([trial], 'trial-1', 'decline').map((row) => row.status)).toEqual([
			'agreement_declined',
		]);
	});

	it('leaves other trials unchanged', () => {
		expect(applyTrialDecisionToList([trial], 'trial-2', 'decline')).toEqual([trial]);
	});
});

describe('resolveLatestTrial', () => {
	it('returns first trial in list', () => {
		expect(resolveLatestTrial([trial, { ...trial, id: 'trial-2' }])).toEqual(trial);
	});

	it('returns undefined for empty list', () => {
		expect(resolveLatestTrial([])).toBeUndefined();
	});
});
