import { describe, expect, it } from 'bun:test';
import {
	formatSignupTrialDateTimeLabel,
	formatSignupTrialScheduledLine,
	getSignupLessonTypeCellContent,
	getSignupRequestRowActionState,
	listSignupRequestDialogActions,
	listSignupRequestDialogTrialActions,
} from '../../../src/lib/signup-requests/signupRequestsTableFormatters';

describe('getSignupLessonTypeCellContent', () => {
	it('builds class cell content with the scheduled class label', () => {
		expect(
			getSignupLessonTypeCellContent({
				lesson_type_id: 'lt-1',
				lesson_type_name: 'Piano',
				lesson_form_name: 'Band',
				signup_policy: 'join_class',
				scheduled_class_id: 'cls-1',
				scheduled_class_label: 'Maandag · 16:00',
				option_label: '45 min',
			} as never),
		).toEqual({
			lessonType: { id: 'lt-1', name: 'Piano' },
			offeringLabel: 'Band',
			classLabel: 'Klas: Maandag · 16:00',
			showWaitlistBadge: false,
			optionLabel: '45 min',
		});
	});

	it('shows waitlist badge for join-class signups without a class', () => {
		expect(
			getSignupLessonTypeCellContent({
				lesson_type_id: 'lt-1',
				lesson_type_name: 'Piano',
				lesson_form_name: 'Band',
				signup_policy: 'join_class',
				scheduled_class_id: null,
				scheduled_class_label: null,
				option_label: null,
			} as never),
		).toEqual({
			lessonType: { id: 'lt-1', name: 'Piano' },
			offeringLabel: 'Band',
			classLabel: null,
			showWaitlistBadge: true,
			optionLabel: null,
		});
	});

	it('returns offering content for staff-assigned signups', () => {
		expect(
			getSignupLessonTypeCellContent({
				lesson_type_id: 'lt-2',
				lesson_type_name: 'Gitaar',
				lesson_form_name: 'Privé',
				signup_policy: 'staff_assigned',
				scheduled_class_id: null,
				scheduled_class_label: null,
				option_label: null,
			} as never),
		).toEqual({
			lessonType: { id: 'lt-2', name: 'Gitaar' },
			offeringLabel: 'Privé',
			classLabel: null,
			showWaitlistBadge: false,
			optionLabel: null,
		});
	});
});

describe('formatSignupTrialDateTimeLabel', () => {
	const formatDate = (date: string) => `DATE:${date}`;
	const formatTimeValue = (time: string) => (time === 'bad' ? '' : `TIME:${time}`);

	it('returns only the date when time is missing', () => {
		expect(formatSignupTrialDateTimeLabel('2026-03-01', null, formatDate, formatTimeValue)).toBe('DATE:2026-03-01');
		expect(formatSignupTrialDateTimeLabel('2026-03-01', undefined, formatDate, formatTimeValue)).toBe(
			'DATE:2026-03-01',
		);
	});

	it('returns only the date when the time formatter yields an empty label', () => {
		expect(formatSignupTrialDateTimeLabel('2026-03-01', 'bad', formatDate, formatTimeValue)).toBe(
			'DATE:2026-03-01',
		);
	});

	it('joins date and time when both are valid', () => {
		expect(formatSignupTrialDateTimeLabel('2026-03-01', '14:30:00', formatDate, formatTimeValue)).toBe(
			'DATE:2026-03-01 · TIME:14:30:00',
		);
	});
});

describe('formatSignupTrialScheduledLine', () => {
	const formatDate = (date: string) => `DATE:${date}`;

	it('returns null when there is no scheduled date', () => {
		expect(
			formatSignupTrialScheduledLine(
				{
					status: 'trial_scheduled',
					trial_scheduled_date: null,
					trial_scheduled_time: null,
					trial_teacher: null,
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
					status: 'pending',
					trial_scheduled_date: '2026-03-01',
					trial_scheduled_time: '14:30:00',
					trial_teacher: {
						user_id: 'tea-1',
						first_name: 'Jan',
						last_name: 'Docent',
						email: 'jan@example.com',
						avatar_url: null,
					},
					trial_cancelled_at: '2026-03-02T10:00:00Z',
				},
				formatDate,
			),
		).toBeNull();
	});

	it('returns null when the signup is not trial_scheduled', () => {
		expect(
			formatSignupTrialScheduledLine(
				{
					status: 'trial_given',
					trial_scheduled_date: '2026-03-01',
					trial_scheduled_time: '14:30:00',
					trial_teacher: {
						user_id: 'tea-1',
						first_name: 'Jan',
						last_name: 'Docent',
						email: 'jan@example.com',
						avatar_url: null,
					},
					trial_cancelled_at: null,
				},
				formatDate,
			),
		).toBeNull();
	});

	it('formats date time and teacher parts', () => {
		expect(
			formatSignupTrialScheduledLine(
				{
					status: 'trial_scheduled',
					trial_scheduled_date: '2026-03-01',
					trial_scheduled_time: '14:30:00',
					trial_teacher: {
						user_id: 'tea-1',
						first_name: 'Jan',
						last_name: 'Docent',
						email: 'jan@example.com',
						avatar_url: null,
					},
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
			showTrialUnmarkGiven: false,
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
			showTrialUnmarkGiven: false,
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
			showTrialUnmarkGiven: false,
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
			showTrialUnmarkGiven: false,
			showReject: false,
			isBusy: false,
		});
	});

	it('offers unmark after the trial was given', () => {
		expect(getSignupRequestRowActionState('trial_given', 'req-1', null, true)).toEqual({
			showProcess: true,
			showTrialSchedule: false,
			showTrialCancel: false,
			showTrialGiven: false,
			showTrialUnmarkGiven: true,
			showReject: true,
			isBusy: false,
		});
	});

	it('hides cancel after the student declined a given trial', () => {
		expect(getSignupRequestRowActionState('agreement_declined', 'req-1', null, true)).toEqual({
			showProcess: true,
			showTrialSchedule: false,
			showTrialCancel: false,
			showTrialGiven: false,
			showTrialUnmarkGiven: false,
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
			showTrialUnmarkGiven: false,
			showReject: true,
			isBusy: true,
		});
	});
});

describe('listSignupRequestDialogActions', () => {
	it('keeps reject and process in the footer for pending without a trial schedule action', () => {
		expect(
			listSignupRequestDialogActions(
				{
					id: 'req-1',
					status: 'pending',
					trial_id: null,
					trial_cancelled_at: null,
				},
				null,
			).map((action) => action.id),
		).toEqual(['reject', 'process']);
	});

	it('includes reject and process in the footer when a trial is scheduled', () => {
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
		).toEqual(['reject', 'process']);
	});

	it('offers delete instead of reject for closed signup statuses', () => {
		expect(
			listSignupRequestDialogActions(
				{
					id: 'req-1',
					status: 'rejected',
					trial_id: null,
					trial_cancelled_at: null,
				},
				null,
			).map((action) => action.id),
		).toEqual(['delete']);
	});

	it('hides staff footer actions for the teacher audience', () => {
		expect(
			listSignupRequestDialogActions(
				{
					id: 'req-1',
					status: 'trial_scheduled',
					trial_id: 'trial-1',
					trial_cancelled_at: null,
				},
				null,
				'teacher',
			),
		).toEqual([]);
	});

	it('returns no footer actions when the row is null', () => {
		expect(listSignupRequestDialogActions(null, null)).toEqual([]);
	});
});

describe('listSignupRequestDialogTrialActions', () => {
	it('offers trial schedule for staff on a pending request without an active trial', () => {
		expect(
			listSignupRequestDialogTrialActions(
				{
					id: 'req-1',
					status: 'pending',
					trial_id: null,
					trial_cancelled_at: null,
				},
				null,
			).map((action) => action.id),
		).toEqual(['trial']);
	});

	it('hides trial schedule for teachers on a pending request', () => {
		expect(
			listSignupRequestDialogTrialActions(
				{
					id: 'req-1',
					status: 'pending',
					trial_id: null,
					trial_cancelled_at: null,
				},
				null,
				'teacher',
			),
		).toEqual([]);
	});

	it('includes cancel and mark_given for an active scheduled trial', () => {
		expect(
			listSignupRequestDialogTrialActions(
				{
					id: 'req-1',
					status: 'trial_scheduled',
					trial_id: 'trial-1',
					trial_cancelled_at: null,
				},
				null,
			).map((action) => action.id),
		).toEqual(['cancel_trial', 'mark_given']);
	});

	it('keeps only mark_given for teachers on an active scheduled trial', () => {
		expect(
			listSignupRequestDialogTrialActions(
				{
					id: 'req-1',
					status: 'trial_scheduled',
					trial_id: 'trial-1',
					trial_cancelled_at: null,
				},
				null,
				'teacher',
			).map((action) => action.id),
		).toEqual(['mark_given']);
	});

	it('offers unmark_given for staff when the trial was given', () => {
		expect(
			listSignupRequestDialogTrialActions(
				{
					id: 'req-1',
					status: 'trial_given',
					trial_id: 'trial-1',
					trial_cancelled_at: null,
				},
				null,
			).map((action) => action.id),
		).toEqual(['unmark_given']);
	});

	it('hides unmark_given for teachers when the trial was given', () => {
		expect(
			listSignupRequestDialogTrialActions(
				{
					id: 'req-1',
					status: 'trial_given',
					trial_id: 'trial-1',
					trial_cancelled_at: null,
				},
				null,
				'teacher',
			),
		).toEqual([]);
	});

	it('returns no trial actions when the row is null', () => {
		expect(listSignupRequestDialogTrialActions(null, null)).toEqual([]);
	});
});
