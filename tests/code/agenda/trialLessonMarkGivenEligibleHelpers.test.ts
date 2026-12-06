import { describe, expect, it } from 'bun:test';
import { isTrialLessonMarkGivenEligible } from '../../../src/components/agenda/useTrialLessonMarkGivenEligible';

describe('isTrialLessonMarkGivenEligible', () => {
	it('returns false when the trial row is missing', () => {
		expect(isTrialLessonMarkGivenEligible(null)).toBe(false);
	});

	it('returns false when the trial is cancelled or already given', () => {
		expect(
			isTrialLessonMarkGivenEligible({
				given_at: null,
				cancelled_at: '2026-01-01T00:00:00Z',
				lesson_signup_requests: { status: 'trial_scheduled' },
			}),
		).toBe(false);
		expect(
			isTrialLessonMarkGivenEligible({
				given_at: '2026-01-01T00:00:00Z',
				cancelled_at: null,
				lesson_signup_requests: { status: 'trial_scheduled' },
			}),
		).toBe(false);
	});

	it('returns true only for an active trial whose signup is still trial_scheduled', () => {
		expect(
			isTrialLessonMarkGivenEligible({
				given_at: null,
				cancelled_at: null,
				lesson_signup_requests: { status: 'trial_scheduled' },
			}),
		).toBe(true);
		expect(
			isTrialLessonMarkGivenEligible({
				given_at: null,
				cancelled_at: null,
				lesson_signup_requests: [{ status: 'trial_given' }],
			}),
		).toBe(false);
	});
});
