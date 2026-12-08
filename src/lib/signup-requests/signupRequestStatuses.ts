import type { StatusTone } from '@/components/ui/status-indicator';
import type { Tables } from '@/integrations/supabase/types';

export type SignupRequestStatus = Tables<'lesson_signup_requests'>['status'];

export type SignupRequestsView = 'all' | 'trials';

/** Staff “open” funnel statuses (still need action). */
export const OPEN_SIGNUP_REQUEST_STATUSES = [
	'pending',
	'trial_scheduled',
	'trial_given',
	'agreement_requested',
] as const satisfies readonly SignupRequestStatus[];

const SIGNUP_REQUEST_STATUS_FILTER_OPEN = 'open';

const SIGNUP_REQUEST_STATUS_META = {
	awaiting_confirmation: { tone: 'muted', label: 'Wacht op e-mailbevestiging', open: false },
	pending: { tone: 'warning', label: 'In afwachting', open: true },
	trial_scheduled: { tone: 'info', label: 'Proefles ingepland', open: true },
	trial_given: { tone: 'primary', label: 'Proefles gegeven', open: true },
	agreement_requested: { tone: 'success', label: 'Wil doorgaan', open: true },
	agreement_declined: { tone: 'destructive', label: 'Stopt', open: false },
	agreement_created: { tone: 'success', label: 'Overeenkomst gemaakt', open: false },
	rejected: { tone: 'destructive', label: 'Afgewezen', open: false },
} as const satisfies Record<SignupRequestStatus, { tone: StatusTone; label: string; open: boolean }>;

export const SIGNUP_REQUEST_STATUS_LABELS: Record<SignupRequestStatus, string> = {
	awaiting_confirmation: SIGNUP_REQUEST_STATUS_META.awaiting_confirmation.label,
	pending: SIGNUP_REQUEST_STATUS_META.pending.label,
	trial_scheduled: SIGNUP_REQUEST_STATUS_META.trial_scheduled.label,
	trial_given: SIGNUP_REQUEST_STATUS_META.trial_given.label,
	agreement_requested: SIGNUP_REQUEST_STATUS_META.agreement_requested.label,
	agreement_declined: SIGNUP_REQUEST_STATUS_META.agreement_declined.label,
	agreement_created: SIGNUP_REQUEST_STATUS_META.agreement_created.label,
	rejected: SIGNUP_REQUEST_STATUS_META.rejected.label,
};

export function isOpenSignupRequestStatus(status: SignupRequestStatus): boolean {
	return SIGNUP_REQUEST_STATUS_META[status].open;
}

export function getSignupRequestStatusTone(status: SignupRequestStatus): StatusTone {
	return SIGNUP_REQUEST_STATUS_META[status].tone;
}

export function signupRequestMatchesStatusFilter(status: SignupRequestStatus, filter: string | null): boolean {
	if (!filter) return true;
	if (filter === SIGNUP_REQUEST_STATUS_FILTER_OPEN) return isOpenSignupRequestStatus(status);
	return status === filter;
}

type SignupStatusQuickFilter = {
	id: string;
	label: string;
	/** null = clear filter (all) */
	value: string | null;
};

function statusQuickFilter(status: SignupRequestStatus): SignupStatusQuickFilter {
	return { id: status, label: SIGNUP_REQUEST_STATUS_LABELS[status], value: status };
}

const TRIALS_VIEW_FILTER_STATUSES = [
	'trial_scheduled',
	'trial_given',
	'agreement_requested',
	'agreement_declined',
	'agreement_created',
] as const satisfies readonly SignupRequestStatus[];

const ALL_VIEW_FILTER_STATUSES = [
	'pending',
	...TRIALS_VIEW_FILTER_STATUSES,
	'rejected',
] as const satisfies readonly SignupRequestStatus[];

const SIGNUP_REQUESTS_ALL_QUICK_FILTERS: SignupStatusQuickFilter[] = [
	{ id: 'open', label: 'Open', value: SIGNUP_REQUEST_STATUS_FILTER_OPEN },
	...ALL_VIEW_FILTER_STATUSES.map(statusQuickFilter),
];

const SIGNUP_REQUESTS_TRIALS_QUICK_FILTERS: SignupStatusQuickFilter[] = [
	{ id: 'open', label: 'Open proeflessen', value: SIGNUP_REQUEST_STATUS_FILTER_OPEN },
	...TRIALS_VIEW_FILTER_STATUSES.map(statusQuickFilter),
];

export function getSignupRequestsQuickFilters(view: SignupRequestsView): SignupStatusQuickFilter[] {
	return view === 'trials' ? SIGNUP_REQUESTS_TRIALS_QUICK_FILTERS : SIGNUP_REQUESTS_ALL_QUICK_FILTERS;
}

export function getDefaultSignupStatusFilter(): string {
	return SIGNUP_REQUEST_STATUS_FILTER_OPEN;
}

const PROCESSABLE_SIGNUP_STATUSES = new Set<SignupRequestStatus>([
	'pending',
	'trial_scheduled',
	'trial_given',
	'agreement_requested',
	'agreement_declined',
]);

export function canProcessSignupRequest(status: SignupRequestStatus): boolean {
	return PROCESSABLE_SIGNUP_STATUSES.has(status);
}

export function canScheduleTrialForSignupRequest(status: SignupRequestStatus): boolean {
	return status === 'pending';
}

export function canMarkTrialGivenForSignupRequest(status: SignupRequestStatus): boolean {
	return status === 'trial_scheduled';
}

export function canUnmarkTrialGivenForSignupRequest(status: SignupRequestStatus): boolean {
	return status === 'trial_given';
}

export function canCancelTrialForSignupRequest(status: SignupRequestStatus): boolean {
	return status === 'trial_scheduled';
}
