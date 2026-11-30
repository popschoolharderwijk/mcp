import type { QuickFilterGroup } from '@/components/ui/data-table';
import {
	SIGNUP_REQUEST_STATUS_FILTER_OPEN,
	SIGNUP_REQUEST_STATUS_LABELS,
	type SignupRequestStatus,
} from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import type { ScheduleTrialLessonSignupRequestPrefill } from '@/lib/trial-lessons/scheduleTrialLessonHelpers';

export type SignupRequestsPageGate = 'loading' | 'denied' | 'ready';

export function resolveSignupRequestsPageGate(isLoading: boolean, isPrivileged: boolean): SignupRequestsPageGate {
	if (isLoading) return 'loading';
	if (!isPrivileged) return 'denied';
	return 'ready';
}

const SIGNUP_STATUS_FILTER_ORDER: SignupRequestStatus[] = [
	'pending',
	'trial_scheduled',
	'approved',
	'rejected',
	'awaiting_confirmation',
];

export function buildSignupRequestStatusQuickFilter(
	value: string | null,
	onChange: (value: string | null) => void,
): QuickFilterGroup {
	return {
		label: 'Status',
		value,
		showAllOption: true,
		allOptionLabel: 'Alle',
		options: [
			{ id: SIGNUP_REQUEST_STATUS_FILTER_OPEN, label: 'Open' },
			...SIGNUP_STATUS_FILTER_ORDER.map((status) => ({
				id: status,
				label: SIGNUP_REQUEST_STATUS_LABELS[status],
			})),
		],
		onChange,
	};
}

export type ScheduleTrialSignupRequestPayload = ScheduleTrialLessonSignupRequestPrefill;

export function buildScheduleTrialSignupRequestPayload(
	trialFor: SignupRequestRowBase | null,
): ScheduleTrialLessonSignupRequestPrefill | null {
	if (!trialFor) return null;
	return {
		id: trialFor.id,
		first_name: trialFor.applicant?.first_name ?? trialFor.first_name,
		last_name: trialFor.applicant?.last_name ?? trialFor.last_name,
		email: trialFor.applicant?.email ?? trialFor.email,
		student_user_id: trialFor.applicant?.user_id ?? null,
		avatar_url: trialFor.applicant?.avatar_url ?? null,
		lesson_type_id: trialFor.lesson_type_id,
		lesson_type_option_id: trialFor.lesson_type_option_id,
		lesson_type_name: trialFor.lesson_type_name,
		notes: trialFor.notes,
	};
}
