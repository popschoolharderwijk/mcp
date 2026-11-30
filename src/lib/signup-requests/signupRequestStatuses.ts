import type { StatusTone } from '@/components/ui/status-indicator';
import type { Tables } from '@/integrations/supabase/types';

export type SignupRequestStatus = Tables<'lesson_signup_requests'>['status'];

export const OPEN_SIGNUP_REQUEST_STATUSES = ['pending', 'trial_scheduled'] as const;

export const SIGNUP_REQUEST_STATUS_FILTER_OPEN = 'open';

function isOpenSignupRequestStatus(status: SignupRequestStatus): boolean {
	return OPEN_SIGNUP_REQUEST_STATUSES.some((openStatus) => openStatus === status);
}

export function signupRequestMatchesStatusFilter(status: SignupRequestStatus, filter: string | null): boolean {
	if (!filter) return true;
	if (filter === SIGNUP_REQUEST_STATUS_FILTER_OPEN) return isOpenSignupRequestStatus(status);
	return status === filter;
}

const SIGNUP_REQUEST_STATUS_META = {
	awaiting_confirmation: { tone: 'muted', label: 'Wacht op e-mailbevestiging' },
	pending: { tone: 'warning', label: 'In afwachting' },
	approved: { tone: 'success', label: 'Goedgekeurd' },
	rejected: { tone: 'destructive', label: 'Afgewezen' },
	trial_scheduled: { tone: 'info', label: 'Proefles ingepland' },
} as const satisfies Record<SignupRequestStatus, { tone: StatusTone; label: string }>;

export const SIGNUP_REQUEST_STATUS_LABELS: Record<SignupRequestStatus, string> = {
	awaiting_confirmation: SIGNUP_REQUEST_STATUS_META.awaiting_confirmation.label,
	pending: SIGNUP_REQUEST_STATUS_META.pending.label,
	approved: SIGNUP_REQUEST_STATUS_META.approved.label,
	rejected: SIGNUP_REQUEST_STATUS_META.rejected.label,
	trial_scheduled: SIGNUP_REQUEST_STATUS_META.trial_scheduled.label,
};

export function getSignupRequestStatusTone(status: SignupRequestStatus): StatusTone {
	return SIGNUP_REQUEST_STATUS_META[status].tone;
}
