import { describe, expect, it } from 'bun:test';
import {
	formatSignupTrialScheduledLine,
	getSignupLessonTypeCellContent,
	getSignupRequestRowActionState,
	listSignupRequestDialogActions,
} from '../../../src/lib/signup-requests/signupRequestsTableFormatters';

describe('getSignupLessonTypeCellContent', () => {
	it('builds group lesson cell content with group label', () => {
		expect(
			getSignupLessonTypeCellContent({
				lesson_type_name: 'Piano',
				lesson_group_name: 'Groep A',
				is_group_lesson: true,
				option_label: '45 min',
			} as never),
		).toEqual({
			lessonTypeName: 'Piano',
			groupLabel: 'Groep: Groep A',
			showWaitlistBadge: false,
			optionLabel: '45 min',
		});
	});

	it('shows waitlist badge for group lessons without a group', () => {
		expect(
			getSignupLessonTypeCellContent({
				lesson_type_name: 'Piano',
				lesson_group_name: null,
				is_group_lesson: true,
				option_label: null,
			} as never),
		).toEqual({
			lessonTypeName: 'Piano',
			groupLabel: null,
			showWaitlistBadge: true,
			optionLabel: null,
		});
	});

	it('returns minimal content for individual lessons', () => {
		expect(
			getSignupLessonTypeCellContent({
				lesson_type_name: 'Gitaar',
				lesson_group_name: null,
				is_group_lesson: false,
				option_label: null,
			} as never),
		).toEqual({
			lessonTypeName: 'Gitaar',
			groupLabel: null,
			showWaitlistBadge: false,
			optionLabel: null,
		});
	});
});

describe('formatSignupTrialScheduledLine', () => {
	const formatDate = (date: string) => `DATE:${date}`;

	it('returns null when there is no scheduled date', () => {
		expect(
			formatSignupTrialScheduledLine(
				{
					trial_scheduled_date: null,
					trial_scheduled_time: null,
					trial_teacher_name: null,
					trial_cancelled_at: null,
				},
				formatDate,
			),
		).toBeNull();
	});

	it('returns null when the trial was cancelled', () => {
		expect(
			formatSignupTrialScheduledLine(
				{
					trial_scheduled_date: '2026-03-01',
					trial_scheduled_time: '14:30:00',
					trial_teacher_name: 'Jan Docent',
					trial_cancelled_at: '2026-03-02T10:00:00Z',
				},
				formatDate,
			),
		).toBeNull();
	});

	it('formats date time and teacher parts', () => {
		expect(
			formatSignupTrialScheduledLine(
				{
					trial_scheduled_date: '2026-03-01',
					trial_scheduled_time: '14:30:00',
					trial_teacher_name: 'Jan Docent',
					trial_cancelled_at: null,
				},
				formatDate,
			),
		).toBe('DATE:2026-03-01 · 14:30 · Jan Docent');
	});
});

describe('getSignupRequestRowActionState', () => {
	it('shows process, trial schedule, and reject for pending requests without an active trial', () => {
		expect(getSignupRequestRowActionState('pending', 'req-1', null, false)).toEqual({
			showProcess: true,
			showTrialSchedule: true,
			showTrialCancel: false,
			showTrialGiven: false,
			showReject: true,
			isBusy: false,
		});
	});

	it('shows cancel and mark_given for trial_scheduled with an active trial', () => {
		expect(getSignupRequestRowActionState('trial_scheduled', 'req-1', null, true)).toEqual({
			showProcess: true,
			showTrialSchedule: false,
			showTrialCancel: true,
			showTrialGiven: true,
			showReject: true,
			isBusy: false,
		});
	});

	it('hides trial schedule when pending but an active trial already exists', () => {
		expect(getSignupRequestRowActionState('pending', 'req-1', null, true)).toEqual({
			showProcess: true,
			showTrialSchedule: false,
			showTrialCancel: false,
			showTrialGiven: false,
			showReject: true,
			isBusy: false,
		});
	});

	it('hides workflow actions for agreement_created requests', () => {
		expect(getSignupRequestRowActionState('agreement_created', 'req-1', null, false)).toEqual({
			showProcess: false,
			showTrialSchedule: false,
			showTrialCancel: false,
			showTrialGiven: false,
			showReject: false,
			isBusy: false,
		});
	});

	it('allows cancelling an active trial after the student declined', () => {
		expect(getSignupRequestRowActionState('agreement_declined', 'req-1', null, true)).toEqual({
			showProcess: true,
			showTrialSchedule: false,
			showTrialCancel: true,
			showTrialGiven: false,
			showReject: true,
			isBusy: false,
		});
	});

	it('marks the matching row as busy', () => {
		expect(getSignupRequestRowActionState('pending', 'req-1', 'req-1', false)).toEqual({
			showProcess: true,
			showTrialSchedule: true,
			showTrialCancel: false,
			showTrialGiven: false,
			showReject: true,
			isBusy: true,
		});
	});
});

describe('listSignupRequestDialogActions', () => {
	it('includes reject, trial, cancel_trial, mark_given, and process when allowed', () => {
		expect(
			listSignupRequestDialogActions(
				{
					id: 'req-1',
					status: 'trial_scheduled',
					trial_id: 'trial-1',
					trial_cancelled_at: null,
				},
				null,
			).map((action) => action.id),
		).toEqual(['delete', 'reject', 'cancel_trial', 'mark_given', 'process']);
	});

	it('returns only delete when the row is null', () => {
		expect(listSignupRequestDialogActions(null, null)).toEqual([{ id: 'delete', disabled: false }]);
	});
});
