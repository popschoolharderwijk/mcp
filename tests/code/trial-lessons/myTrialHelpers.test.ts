import { describe, expect, it } from 'bun:test';
import type { SignupRequestStatus } from '../../../src/lib/signup-requests/signupRequestStatuses';
import {
	applyTrialCancelToList,
	applyTrialDecisionToList,
	resolveLatestTrial,
} from '../../../src/lib/trial-lessons/myTrialHelpers';

const trial: {
	id: string;
	signup_status: SignupRequestStatus;
	student_decision_at: string | null;
	scheduled_date: string;
	scheduled_start_time: string;
} = {
	id: 'trial-1',
	signup_status: 'trial_given',
	student_decision_at: null,
	scheduled_date: '2026-09-07',
	scheduled_start_time: '14:00:00',
};

describe('applyTrialDecisionToList', () => {
	it('updates matching trial signup status to agreement_requested on confirm', () => {
		const updated = applyTrialDecisionToList([trial], 'trial-1', 'confirm');
		expect(updated[0]?.signup_status).toBe('agreement_requested');
		expect(updated[0]?.student_decision_at).toBeTruthy();
	});

	it('updates matching trial signup status to agreement_declined on decline', () => {
		expect(applyTrialDecisionToList([trial], 'trial-1', 'decline')[0]?.signup_status).toBe('agreement_declined');
	});

	it('leaves other trials unchanged', () => {
		expect(applyTrialDecisionToList([trial], 'trial-2', 'decline')).toEqual([trial]);
	});
});

describe('applyTrialCancelToList', () => {
	it('removes the cancelled trial and keeps other trials', () => {
		const other = { ...trial, id: 'trial-2' };
		expect(applyTrialCancelToList([trial, other], 'trial-1')).toEqual([other]);
	});

	it('returns the same list when the trial id is unknown', () => {
		expect(applyTrialCancelToList([trial], 'trial-missing')).toEqual([trial]);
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
