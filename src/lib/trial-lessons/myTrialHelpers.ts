import type { SignupRequestStatus } from '@/lib/signup-requests/signupRequestStatuses';

export type TrialDecision = 'confirm' | 'decline';

function resolveTrialDecisionStatus(decision: TrialDecision): SignupRequestStatus {
	return decision === 'confirm' ? 'agreement_requested' : 'agreement_declined';
}

export function resolveTrialDecisionSuccessToast(decision: TrialDecision): string {
	return decision === 'confirm' ? 'Bedankt! We nemen contact op.' : 'Bedankt voor je terugkoppeling.';
}

export function shouldShowTrialDecisionButtons(status: SignupRequestStatus): boolean {
	return status === 'trial_scheduled' || status === 'trial_given';
}

export function shouldShowTrialAgreementRequestedMessage(status: SignupRequestStatus): boolean {
	return status === 'agreement_requested';
}

export function applyTrialDecisionToList<
	T extends { id: string; signup_status: SignupRequestStatus; student_decision_at: string | null },
>(trials: T[], trialId: string, decision: TrialDecision): T[] {
	const nextStatus = resolveTrialDecisionStatus(decision);
	const decidedAt = new Date().toISOString();
	return trials.map((trial) =>
		trial.id === trialId ? { ...trial, signup_status: nextStatus, student_decision_at: decidedAt } : trial,
	);
}

export function resolveLatestTrial<T extends { scheduled_date: string }>(trials: T[]): T | undefined {
	return trials[0];
}

export function formatTrialScheduledTime(scheduledStartTime: string): string {
	return scheduledStartTime.slice(0, 5);
}

type MyTrialViewState = 'auth-loading' | 'unauthenticated' | 'loading' | 'empty' | 'content';

export type MyTrialContentState = Exclude<MyTrialViewState, 'auth-loading' | 'unauthenticated'>;
