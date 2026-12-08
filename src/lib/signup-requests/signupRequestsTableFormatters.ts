import type { Tables } from '@/integrations/supabase/types';
import { DATE_TIME_UI_SEPARATOR } from '@/lib/date/date-format';
import { getDisplayName } from '@/lib/display-name';
import {
	canCancelTrialForSignupRequest,
	canMarkTrialGivenForSignupRequest,
	canProcessSignupRequest,
	canScheduleTrialForSignupRequest,
	canUnmarkTrialGivenForSignupRequest,
} from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';

type SignupLessonTypeSecondary = { kind: 'group'; groupName: string } | { kind: 'waitlist' } | null;

export interface SignupLessonTypeCellContent {
	lessonType: {
		id: string;
		name: string;
		icon: string | null;
		color: string | null;
	} | null;
	groupLabel: string | null;
	showWaitlistBadge: boolean;
	optionLabel: string | null;
}

function getSignupLessonTypeSecondary(
	row: Pick<SignupRequestRowBase, 'lesson_group_name' | 'is_group_lesson'>,
): SignupLessonTypeSecondary {
	if (row.lesson_group_name) {
		return { kind: 'group', groupName: row.lesson_group_name };
	}
	if (row.is_group_lesson) {
		return { kind: 'waitlist' };
	}
	return null;
}

function formatSignupGroupLabel(groupName: string): string {
	return `Groep: ${groupName}`;
}

export function getSignupLessonTypeCellContent(row: SignupRequestRowBase): SignupLessonTypeCellContent {
	const secondary = getSignupLessonTypeSecondary(row);
	return {
		lessonType: row.lesson_type_name
			? {
					id: row.lesson_type_id,
					name: row.lesson_type_name,
					icon: row.lesson_type_icon,
					color: row.lesson_type_color,
				}
			: null,
		groupLabel: secondary?.kind === 'group' ? formatSignupGroupLabel(secondary.groupName) : null,
		showWaitlistBadge: secondary?.kind === 'waitlist',
		optionLabel: row.option_label,
	};
}

function formatSignupTrialTimePart(time: string | null): string | null {
	if (!time) {
		return null;
	}
	return time.slice(0, 5);
}

function appendSignupTrialDetail(line: string, part: string | null): string {
	if (!part) {
		return line;
	}
	return `${line}${DATE_TIME_UI_SEPARATOR}${part}`;
}

export function formatSignupTrialDateTimeLabel(
	scheduledDate: string,
	scheduledTime: string | null | undefined,
	formatDate: (date: string) => string,
	formatTimeValue: (time: string) => string,
): string {
	if (!scheduledTime) return formatDate(scheduledDate);
	const timeLabel = formatTimeValue(scheduledTime);
	if (!timeLabel) return formatDate(scheduledDate);
	return `${formatDate(scheduledDate)}${DATE_TIME_UI_SEPARATOR}${timeLabel}`;
}

export function formatSignupTrialScheduledLine(
	row: Pick<
		SignupRequestRowBase,
		'status' | 'trial_scheduled_date' | 'trial_scheduled_time' | 'trial_teacher' | 'trial_cancelled_at'
	>,
	formatDate: (date: string) => string,
): string | null {
	if (row.status !== 'trial_scheduled' || !row.trial_scheduled_date || row.trial_cancelled_at != null) {
		return null;
	}

	const withTime = appendSignupTrialDetail(
		formatDate(row.trial_scheduled_date),
		formatSignupTrialTimePart(row.trial_scheduled_time),
	);
	return appendSignupTrialDetail(withTime, row.trial_teacher ? getDisplayName(row.trial_teacher) : null);
}

interface SignupRequestRowActionState {
	showProcess: boolean;
	showTrialSchedule: boolean;
	showTrialCancel: boolean;
	showTrialGiven: boolean;
	showTrialUnmarkGiven: boolean;
	showReject: boolean;
	isBusy: boolean;
}

export type SignupRequestDialogActionId =
	| 'delete'
	| 'reject'
	| 'trial'
	| 'cancel_trial'
	| 'mark_given'
	| 'unmark_given'
	| 'process';

export type SignupRequestAudience = 'staff' | 'teacher';

interface SignupRequestDialogActionItem {
	id: SignupRequestDialogActionId;
	disabled: boolean;
}

export function getSignupRequestRowActionState(
	status: Tables<'lesson_signup_requests'>['status'],
	rowId: string,
	busyId: string | null,
	hasActiveTrial: boolean,
): SignupRequestRowActionState {
	return {
		showProcess: canProcessSignupRequest(status),
		showTrialSchedule: canScheduleTrialForSignupRequest(status) && !hasActiveTrial,
		showTrialCancel: canCancelTrialForSignupRequest(status) && hasActiveTrial,
		showTrialGiven: canMarkTrialGivenForSignupRequest(status) && hasActiveTrial,
		showTrialUnmarkGiven: canUnmarkTrialGivenForSignupRequest(status) && hasActiveTrial,
		showReject: canProcessSignupRequest(status),
		isBusy: busyId === rowId,
	};
}

type SignupRequestDialogActionRow = {
	status: Tables<'lesson_signup_requests'>['status'];
	id: string;
	trial_id: string | null;
	trial_cancelled_at: string | null;
};

function signupRequestDialogActionState(row: SignupRequestDialogActionRow, busyId: string | null) {
	const hasActiveTrial = row.trial_id != null && row.trial_cancelled_at == null;
	return getSignupRequestRowActionState(row.status, row.id, busyId, hasActiveTrial);
}

/** Footer actions for the signup detail dialog (not trial-section-specific). */
export function listSignupRequestDialogActions(
	row: SignupRequestDialogActionRow | null,
	busyId: string | null,
	audience: SignupRequestAudience = 'staff',
): SignupRequestDialogActionItem[] {
	if (!row || audience === 'teacher') return [];
	const state = signupRequestDialogActionState(row, busyId);
	const actions: SignupRequestDialogActionItem[] = [];
	// Reject while the funnel is open; delete cleans up closed statuses.
	if (state.showReject) actions.push({ id: 'reject', disabled: state.isBusy });
	else actions.push({ id: 'delete', disabled: state.isBusy });
	if (state.showProcess) actions.push({ id: 'process', disabled: state.isBusy });
	return actions;
}

/** Trial-tab actions shown under the Proefles panel. */
export function listSignupRequestDialogTrialActions(
	row: SignupRequestDialogActionRow | null,
	busyId: string | null,
	audience: SignupRequestAudience = 'staff',
): SignupRequestDialogActionItem[] {
	if (!row) return [];
	const state = signupRequestDialogActionState(row, busyId);
	const actions: SignupRequestDialogActionItem[] = [];
	if (audience === 'staff' && state.showTrialSchedule) {
		actions.push({ id: 'trial', disabled: state.isBusy });
	}
	if (audience === 'staff' && state.showTrialCancel) {
		actions.push({ id: 'cancel_trial', disabled: state.isBusy });
	}
	if (state.showTrialGiven) actions.push({ id: 'mark_given', disabled: state.isBusy });
	if (audience === 'staff' && state.showTrialUnmarkGiven) {
		actions.push({ id: 'unmark_given', disabled: state.isBusy });
	}
	return actions;
}
