import { describe, expect, it } from 'bun:test';
import {
	buildOptionLabelMap,
	buildSignupApplicantEmailOrFilter,
	buildSignupApplicantMap,
	buildTeacherProfileMap,
	buildTrialMap,
	collectTeacherUserIds,
	collectUniqueOptionIds,
	enrichSignupRequestRow,
	formatSignupScheduledClassLabel,
	resolveSignupApplicantPeekKind,
	signupApplicantDisplayProfile,
	signupApplicantForEmail,
} from '../../../src/lib/signup-requests/signupRequestEnrichmentHelpers';
import type { SignupRequestRowBase } from '../../../src/lib/signup-requests/signupRequestsPageHelpers';

const baseRow = {
	id: 'req-1',
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	phone_number: null,
	date_of_birth: '2010-05-01',
	parent_name: null,
	parent_email: null,
	parent_phone_number: null,
	notes: null,
	status: 'pending',
	created_at: '2026-01-01T00:00:00Z',
	processed_at: null,
	lesson_type_id: 'lt-1',
	lesson_form_id: 'off-1',
	lesson_form_option_id: 'opt-1',
	scheduled_class_id: null,
	lesson_type_name: 'Piano',
	lesson_form_name: 'Privé',
	signup_policy: 'staff_assigned' as const,
	payment_mode: 'subscription' as const,
	scheduled_class_label: null,
	option_label: null,
	trial_scheduled_date: null,
	trial_scheduled_time: null,
	trial_teacher: null,
} as unknown as SignupRequestRowBase;

describe('collectUniqueOptionIds', () => {
	it('returns unique non-null option ids', () => {
		expect(
			collectUniqueOptionIds([
				{ ...baseRow, lesson_form_option_id: 'opt-1' },
				{ ...baseRow, id: 'req-2', lesson_form_option_id: 'opt-1' },
				{ ...baseRow, id: 'req-3', lesson_form_option_id: null },
			]),
		).toEqual(['opt-1']);
	});
});

describe('formatSignupScheduledClassLabel', () => {
	it('returns null when the class join is missing', () => {
		expect(formatSignupScheduledClassLabel(null)).toBeNull();
	});

	it('joins the Dutch day name and start time', () => {
		expect(formatSignupScheduledClassLabel({ day_of_week: 1, start_time: '16:00:00' })).toBe('Maandag · 16:00');
	});
});

describe('buildOptionLabelMap', () => {
	it('maps option ids to formatted labels', () => {
		const optionMap = buildOptionLabelMap(
			[
				{
					id: 'opt-1',
					duration_minutes: 45,
					frequency: 'weekly',
					price_youth_cents: 2500,
					price_adult_cents: 3000,
				},
			],
			'2010-05-01',
			'subscription',
		);
		expect(optionMap.get('opt-1')).toBe('45 min · Wekelijks · €25 per les');
	});
});

describe('buildTrialMap', () => {
	it('indexes active trials by signup request id and skips cancelled rows when active exists', () => {
		const trialMap = buildTrialMap([
			{
				id: 'trial-1',
				signup_request_id: 'req-1',
				scheduled_date: '2026-09-15',
				scheduled_start_time: '14:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-1',
				agenda_event_id: 'evt-1',
				given_at: null,
				cancelled_at: null,
				room_name: 'Studio',
			},
			{
				id: 'trial-old',
				signup_request_id: 'req-1',
				scheduled_date: '2026-09-10',
				scheduled_start_time: '10:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-2',
				agenda_event_id: null,
				given_at: null,
				cancelled_at: '2026-09-11T10:00:00Z',
				room_name: 'Studio',
			},
		]);
		expect(trialMap.get('req-1')).toEqual({
			id: 'trial-1',
			scheduled_date: '2026-09-15',
			scheduled_start_time: '14:00',
			duration_minutes: 30,
			teacher_user_id: 'tea-1',
			agenda_event_id: 'evt-1',
			given_at: null,
			cancelled_at: null,
			room_name: 'Studio',
		});
		expect(trialMap.size).toBe(1);
	});

	it('replaces a cancelled trial when a later active trial appears in the list', () => {
		const trialMap = buildTrialMap([
			{
				id: 'trial-cancelled',
				signup_request_id: 'req-1',
				scheduled_date: '2026-09-10',
				scheduled_start_time: '10:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-2',
				agenda_event_id: null,
				given_at: null,
				cancelled_at: '2026-09-11T10:00:00Z',
				room_name: 'Studio',
			},
			{
				id: 'trial-active',
				signup_request_id: 'req-1',
				scheduled_date: '2026-09-15',
				scheduled_start_time: '14:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-1',
				agenda_event_id: 'evt-active',
				given_at: null,
				cancelled_at: null,
				room_name: 'Studio',
			},
		]);
		expect(trialMap.get('req-1')?.id).toBe('trial-active');
	});

	it('keeps a cancelled trial when no active trial exists', () => {
		const trialMap = buildTrialMap([
			{
				id: 'trial-cancelled',
				signup_request_id: 'req-1',
				scheduled_date: '2026-09-10',
				scheduled_start_time: '10:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-2',
				agenda_event_id: null,
				given_at: null,
				cancelled_at: '2026-09-11T10:00:00Z',
				room_name: 'Studio',
			},
		]);
		expect(trialMap.get('req-1')?.id).toBe('trial-cancelled');
	});
});

describe('buildTeacherProfileMap', () => {
	it('maps teacher user ids to profile rows', () => {
		const profile = {
			user_id: 'tea-1',
			first_name: 'Piet',
			last_name: 'Docent',
			email: 'piet@example.com',
			avatar_url: null,
		};
		const teacherProfiles = buildTeacherProfileMap([profile]);
		expect(teacherProfiles.get('tea-1')).toEqual(profile);
	});
});

describe('collectTeacherUserIds', () => {
	it('returns unique teacher user ids from trial map values', () => {
		const trialMap = buildTrialMap([
			{
				id: 'trial-1',
				signup_request_id: 'req-1',
				scheduled_date: '2026-09-15',
				scheduled_start_time: '14:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-1',
				agenda_event_id: null,
				given_at: null,
				cancelled_at: null,
				room_name: 'Studio',
			},
			{
				id: 'trial-2',
				signup_request_id: 'req-2',
				scheduled_date: '2026-09-16',
				scheduled_start_time: '15:00',
				duration_minutes: 30,
				teacher_user_id: 'tea-1',
				agenda_event_id: null,
				given_at: null,
				cancelled_at: null,
				room_name: 'Studio',
			},
		]);
		expect(collectTeacherUserIds(trialMap)).toEqual(['tea-1']);
	});
});

describe('signup applicants', () => {
	const profile = {
		user_id: 'user-1',
		first_name: 'Anna',
		last_name: 'Jansen',
		email: 'Anna@Example.com',
		avatar_url: 'https://example.com/anna.png',
	};

	it('matches an existing profile by email ignoring case and attaches peek kind', () => {
		const applicants = buildSignupApplicantMap(
			[profile, { ...profile, user_id: 'user-2', first_name: 'Other' }],
			new Set(['user-1']),
			new Set(),
		);
		expect(signupApplicantForEmail('anna@example.com', applicants)).toEqual({
			...profile,
			peekKind: 'student',
		});
		expect(signupApplicantForEmail('missing@example.com', applicants)).toBeNull();
	});

	it('builds a case-insensitive email filter and skips blank emails', () => {
		expect(buildSignupApplicantEmailOrFilter([' Anna@Example.com ', '', 'piet@example.com'])).toBe(
			'email.ilike."anna@example.com",email.ilike."piet@example.com"',
		);
		expect(buildSignupApplicantEmailOrFilter([' ', ''])).toBeNull();
	});

	it('uses the existing profile for display without peek kind and falls back to the signup name', () => {
		expect(
			signupApplicantDisplayProfile({
				first_name: 'Form',
				last_name: 'Name',
				email: 'anna@example.com',
				phone_number: '0612345678',
				applicant: { ...profile, peekKind: 'student' },
			}),
		).toEqual({ ...profile, phone_number: '0612345678' });
		expect(
			signupApplicantDisplayProfile({
				first_name: 'Form',
				last_name: 'Name',
				email: 'anna@example.com',
				phone_number: '0612345678',
				applicant: null,
			}),
		).toEqual({
			first_name: 'Form',
			last_name: 'Name',
			email: 'anna@example.com',
			avatar_url: null,
			phone_number: '0612345678',
		});
	});
});

describe('resolveSignupApplicantPeekKind', () => {
	it('prefers student when the applicant is both student and teacher', () => {
		expect(resolveSignupApplicantPeekKind('u-1', new Set(['u-1']), new Set(['u-1']))).toBe('student');
	});

	it('uses teacher when the applicant is only a teacher', () => {
		expect(resolveSignupApplicantPeekKind('u-1', new Set(), new Set(['u-1']))).toBe('teacher');
	});

	it('falls back to user when the applicant has no student or teacher row', () => {
		expect(resolveSignupApplicantPeekKind('u-1', new Set(['other']), new Set(['other']))).toBe('user');
	});
});

describe('enrichSignupRequestRow', () => {
	it('adds option label and trial teacher details', () => {
		const optionMap = new Map([['opt-1', '45 min · Wekelijks · €25']]);
		const trialMap = new Map([
			[
				'req-1',
				{
					id: 'trial-1',
					scheduled_date: '2026-09-15',
					scheduled_start_time: '14:00',
					duration_minutes: 30,
					teacher_user_id: 'tea-1',
					agenda_event_id: 'evt-1',
					given_at: null,
					cancelled_at: null,
					room_name: 'Studio',
				},
			],
		]);
		const teacherProfile = {
			user_id: 'tea-1',
			first_name: 'Piet',
			last_name: 'Docent',
			email: 'piet@example.com',
			avatar_url: null,
		};
		const teacherProfiles = new Map([['tea-1', teacherProfile]]);

		expect(enrichSignupRequestRow(baseRow, optionMap, trialMap, teacherProfiles)).toEqual({
			...baseRow,
			option_label: '45 min · Wekelijks · €25',
			trial_id: 'trial-1',
			trial_scheduled_date: '2026-09-15',
			trial_scheduled_time: '14:00',
			trial_duration_minutes: 30,
			trial_teacher: teacherProfile,
			trial_agenda_event_id: 'evt-1',
			trial_given_at: null,
			trial_cancelled_at: null,
			trial_room_name: 'Studio',
		});
	});
});
