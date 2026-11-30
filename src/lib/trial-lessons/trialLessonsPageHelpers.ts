import type { QuickFilterGroup } from '@/components/ui/data-table';
import type { EnrichedTrialLessonStaff } from '@/lib/trial-lessons/enrichTrialLessons';
import {
	getTrialStatusLabel,
	TRIAL_LESSON_STATUS_FILTER_OPEN,
	TRIAL_STATUS_FILTER_ORDER,
} from '@/lib/trial-lessons/statusLabels';

export type TrialLessonStaffStatus = EnrichedTrialLessonStaff['status'];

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

export function showTrialGivenButton(status: TrialLessonStaffStatus): boolean {
	return status === 'scheduled';
}

export function showTrialAgreementButton(status: TrialLessonStaffStatus): boolean {
	return status === 'agreement_requested';
}

export function showTrialCancelButton(status: TrialLessonStaffStatus): boolean {
	return status === 'scheduled' || status === 'given';
}

export type TrialLessonDialogActionId = 'given' | 'agreement' | 'cancel';

export interface TrialLessonDialogActionItem {
	id: TrialLessonDialogActionId;
}

export function listTrialLessonDialogActions(status: TrialLessonStaffStatus | null): TrialLessonDialogActionItem[] {
	if (!status) return [];
	const actions: TrialLessonDialogActionItem[] = [];
	if (showTrialCancelButton(status)) actions.push({ id: 'cancel' });
	if (showTrialGivenButton(status)) actions.push({ id: 'given' });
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
