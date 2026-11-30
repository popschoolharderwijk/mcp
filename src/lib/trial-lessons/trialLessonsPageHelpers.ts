import type { QuickFilterGroup } from '@/components/ui/data-table';
import type { EnrichedTrialLessonStaff } from '@/lib/trial-lessons/enrichTrialLessons';
import {
	getTrialStatusLabel,
	TRIAL_LESSON_STATUS_FILTER_OPEN,
	TRIAL_STATUS_FILTER_ORDER,
} from '@/lib/trial-lessons/statusLabels';

/** Query key for the open trial-lesson detail dialog on `/trial-lessons`. */
export const TRIAL_LESSON_DETAIL_PARAM = 'trial';

export type TrialLessonStaffStatus = EnrichedTrialLessonStaff['status'];

export function parseTrialLessonDetailId(params: URLSearchParams): string | null {
	const value = params.get(TRIAL_LESSON_DETAIL_PARAM);
	if (!value) return null;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

/**
 * Set or clear the trial detail query key while preserving unrelated params.
 */
export function buildTrialLessonDetailSearchParams(current: URLSearchParams, trialId: string | null): URLSearchParams {
	const next = new URLSearchParams(current);
	if (trialId) {
		next.set(TRIAL_LESSON_DETAIL_PARAM, trialId);
	} else {
		next.delete(TRIAL_LESSON_DETAIL_PARAM);
	}
	return next;
}

export function findTrialLessonById<T extends { id: string }>(rows: T[], trialId: string | null): T | null {
	if (!trialId) return null;
	return rows.find((row) => row.id === trialId) ?? null;
}

export interface TrialLessonConvertParams {
	fromTrial: string;
	studentUserId: string;
	lessonTypeId: string;
	optionId?: string | null;
}

export function buildTrialLessonConvertParams(row: EnrichedTrialLessonStaff): TrialLessonConvertParams {
	return {
		fromTrial: row.id,
		studentUserId: row.student_user_id,
		lessonTypeId: row.lesson_type_id,
		optionId: row.lesson_type_option_id,
	};
}

export function buildTrialLessonConvertSearchParams(params: TrialLessonConvertParams): URLSearchParams {
	const searchParams = new URLSearchParams({
		fromTrial: params.fromTrial,
		studentUserId: params.studentUserId,
		lessonTypeId: params.lessonTypeId,
	});
	if (params.optionId) {
		searchParams.set('optionId', params.optionId);
	}
	return searchParams;
}

/** Agenda / teacher path: only scheduled → given is allowed for non-privileged users. */
export function showTrialGivenButton(status: TrialLessonStaffStatus): boolean {
	return status === 'scheduled';
}

/** Staff trial dialog: privileged may mark given from any status (off-system lessons). */
function showTrialStaffGivenButton(status: TrialLessonStaffStatus): boolean {
	return status !== 'given';
}

function showTrialAgreementButton(status: TrialLessonStaffStatus): boolean {
	return status === 'agreement_requested';
}

function showTrialCancelButton(status: TrialLessonStaffStatus): boolean {
	return status !== 'cancelled';
}

export type TrialLessonDialogActionId = 'given' | 'agreement' | 'cancel';

export interface TrialLessonDialogActionItem {
	id: TrialLessonDialogActionId;
}

export function listTrialLessonDialogActions(status: TrialLessonStaffStatus | null): TrialLessonDialogActionItem[] {
	if (!status) return [];
	const actions: TrialLessonDialogActionItem[] = [];
	if (showTrialCancelButton(status)) actions.push({ id: 'cancel' });
	if (showTrialStaffGivenButton(status)) actions.push({ id: 'given' });
	if (showTrialAgreementButton(status)) actions.push({ id: 'agreement' });
	return actions;
}

export function buildTrialLessonStatusQuickFilter(
	value: string | null,
	onChange: (value: string | null) => void,
): QuickFilterGroup {
	return {
		label: 'Status',
		value,
		showAllOption: true,
		allOptionLabel: 'Alle',
		options: [
			{ id: TRIAL_LESSON_STATUS_FILTER_OPEN, label: 'Open' },
			...TRIAL_STATUS_FILTER_ORDER.map((status) => ({
				id: status,
				label: getTrialStatusLabel(status, 'staff'),
			})),
		],
		onChange,
	};
}
