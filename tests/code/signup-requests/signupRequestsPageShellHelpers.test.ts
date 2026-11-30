import { describe, expect, it } from 'bun:test';
import { signupRequestMatchesStatusFilter } from '../../../src/lib/signup-requests/signupRequestStatuses';
import { buildScheduleTrialSignupRequestPayload } from '../../../src/lib/signup-requests/signupRequestsPageShellHelpers';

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
	date_of_birth: null,
	parent_name: null,
	parent_email: null,
	parent_phone_number: null,
	lesson_type_name: 'Piano',
	lesson_group_name: null,
	is_group_lesson: false,
	option_label: null,
	trial_scheduled_date: null,
	trial_scheduled_time: null,
	trial_teacher_name: null,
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
	it('treats open as pending and trial scheduled only', () => {
		expect(signupRequestMatchesStatusFilter('pending', 'open')).toBe(true);
		expect(signupRequestMatchesStatusFilter('trial_scheduled', 'open')).toBe(true);
		expect(signupRequestMatchesStatusFilter('approved', 'open')).toBe(false);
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
