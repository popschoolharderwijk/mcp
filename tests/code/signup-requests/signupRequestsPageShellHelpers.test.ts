import { describe, expect, it } from 'bun:test';
import { signupRequestMatchesStatusFilter } from '../../../src/lib/signup-requests/signupRequestStatuses';
import {
	buildScheduleTrialSignupRequestPayload,
	filterSignupRowsForView,
	resolveSignupRequestsPageGate,
} from '../../../src/lib/signup-requests/signupRequestsPageShellHelpers';

const signupRow = {
	id: 'req-1',
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	lesson_type_id: 'lt-1',
	lesson_type_option_id: 'opt-1',
	status: 'pending' as const,
	created_at: '2026-01-01T00:00:00Z',
	updated_at: '2026-01-01T00:00:00Z',
	processed_at: null,
	processed_by: null,
	lesson_group_id: null,
	notes: 'Wil graag maandag',
	phone_number: null,
	date_of_birth: '2010-05-01',
	parent_name: null,
	parent_email: null,
	parent_phone_number: null,
	lesson_type_name: 'Piano',
	lesson_group_name: null,
	is_group_lesson: false,
	option_label: null,
	trial_scheduled_date: null,
	trial_scheduled_time: null,
	trial_teacher: null,
	applicant: {
		user_id: 'stu-1',
		first_name: 'Anna',
		last_name: 'Bakker',
		email: 'anna@example.com',
		avatar_url: 'https://example.com/anna.png',
		peekKind: 'student' as const,
	},
};

describe('signupRequestMatchesStatusFilter', () => {
	it('treats open as staff-action funnel statuses', () => {
		expect(signupRequestMatchesStatusFilter('pending', 'open')).toBe(true);
		expect(signupRequestMatchesStatusFilter('trial_scheduled', 'open')).toBe(true);
		expect(signupRequestMatchesStatusFilter('trial_given', 'open')).toBe(true);
		expect(signupRequestMatchesStatusFilter('agreement_requested', 'open')).toBe(true);
		expect(signupRequestMatchesStatusFilter('agreement_created', 'open')).toBe(false);
		expect(signupRequestMatchesStatusFilter('rejected', null)).toBe(true);
	});
});

describe('buildScheduleTrialSignupRequestPayload', () => {
	it('uses applicant user id when present and clears it when missing', () => {
		expect(buildScheduleTrialSignupRequestPayload(signupRow as never)?.student_user_id).toBe('stu-1');
		expect(
			buildScheduleTrialSignupRequestPayload({ ...signupRow, applicant: null } as never)?.student_user_id,
		).toBeNull();
		expect(buildScheduleTrialSignupRequestPayload(null)).toBeNull();
	});
});

describe('filterSignupRowsForView', () => {
	it('keeps only active trials on the trials view', () => {
		const rows = [
			{ ...signupRow, id: 'active', trial_id: 't-1', trial_cancelled_at: null },
			{ ...signupRow, id: 'cancelled', trial_id: 't-2', trial_cancelled_at: '2026-01-02T00:00:00Z' },
			{ ...signupRow, id: 'none', trial_id: null, trial_cancelled_at: null },
		] as never[];

		expect(filterSignupRowsForView(rows, 'all')).toHaveLength(3);
		expect(filterSignupRowsForView(rows, 'trials').map((row) => row.id)).toEqual(['active']);
	});
});

describe('resolveSignupRequestsPageGate', () => {
	it('allows teachers on the trials view and denies them on all signups', () => {
		expect(resolveSignupRequestsPageGate(false, false, { view: 'trials', isTeacher: true })).toBe('ready');
		expect(resolveSignupRequestsPageGate(false, false, { view: 'all', isTeacher: true })).toBe('denied');
	});

	it('keeps all-signups privileged-only while loading stays loading', () => {
		expect(resolveSignupRequestsPageGate(true, true, { view: 'all', isTeacher: false })).toBe('loading');
		expect(resolveSignupRequestsPageGate(false, true, { view: 'all', isTeacher: false })).toBe('ready');
		expect(resolveSignupRequestsPageGate(false, false, { view: 'all', isTeacher: false })).toBe('denied');
	});
});
