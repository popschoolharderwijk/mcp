import { describe, expect, it } from 'bun:test';
import type { FreeSlotForTeacher } from '../../../src/lib/agreementSlots';
import {
	buildScheduleTrialLessonPayload,
	canSubmitScheduleTrialLesson,
	formatTrialLessonDateHeader,
	getScheduleTrialLessonErrorMessage,
	getScheduleTrialLessonResetValues,
	groupFreeSlotsByDate,
	todayPlus,
} from '../../../src/lib/trial-lessons/scheduleTrialLessonHelpers';

const selectedSlot: FreeSlotForTeacher = {
	date: '2026-09-07',
	day_of_week: 1,
	start_time: '09:00:00',
	end_time: '09:30:00',
	teacher_user_id: 'teacher-1',
	room_name: 'Studio',
};

describe('todayPlus', () => {
	it('returns iso date string', () => {
		expect(todayPlus(0)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});
});

describe('formatTrialLessonDateHeader', () => {
	it('includes weekday and month name', () => {
		expect(formatTrialLessonDateHeader('2026-09-07')).toContain('september');
	});
});

describe('buildScheduleTrialLessonPayload', () => {
	it('omits manual student fields when signup request exists', () => {
		expect(
			buildScheduleTrialLessonPayload({
				signupRequestId: 'req-1',
				lessonTypeId: 'lt-1',
				lessonTypeOptionId: null,
				teacherUserId: 'teacher-1',
				scheduledDate: '2026-09-07',
				scheduledStartTime: '09:00:00',
				durationMinutes: 30,
				notes: '',
				studentEmail: 'anna@example.com',
				studentFirstName: 'Anna',
				studentLastName: 'Bakker',
				hasSignupRequest: true,
			}),
		).toEqual({
			signup_request_id: 'req-1',
			teacher_user_id: 'teacher-1',
			lesson_type_id: 'lt-1',
			lesson_type_option_id: null,
			scheduled_date: '2026-09-07',
			scheduled_start_time: '09:00:00',
			duration_minutes: 30,
			notes: null,
			student_email: undefined,
			student_first_name: undefined,
			student_last_name: undefined,
		});
	});
});

describe('getScheduleTrialLessonErrorMessage', () => {
	it('prefers response error over invoke error', () => {
		expect(getScheduleTrialLessonErrorMessage({ error: 'Conflict' }, 'Network error')).toBe('Conflict');
	});
});

describe('canSubmitScheduleTrialLesson', () => {
	it('rejects when no slot is selected', () => {
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: true,
				lessonTypeId: 'lt-1',
				selectedStudentUserId: 'student-1',
				selected: null,
			}),
		).toBe(false);
	});

	it('allows submit for a signup request once a slot is selected', () => {
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: true,
				lessonTypeId: null,
				selectedStudentUserId: null,
				selected: selectedSlot,
			}),
		).toBe(true);
	});

	it('requires lesson type and student for standalone scheduling', () => {
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: false,
				lessonTypeId: null,
				selectedStudentUserId: 'student-1',
				selected: selectedSlot,
			}),
		).toBe(false);
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: false,
				lessonTypeId: 'lt-1',
				selectedStudentUserId: null,
				selected: selectedSlot,
			}),
		).toBe(false);
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: false,
				lessonTypeId: 'lt-1',
				selectedStudentUserId: 'student-1',
				selected: selectedSlot,
			}),
		).toBe(true);
	});
});

describe('getScheduleTrialLessonResetValues', () => {
	it('prefills student fields from signup request', () => {
		const values = getScheduleTrialLessonResetValues({
			email: 'anna@example.com',
			first_name: 'Anna',
			last_name: 'Bakker',
		});
		expect(values.studentEmail).toBe('anna@example.com');
		expect(values.studentFirstName).toBe('Anna');
		expect(values.studentLastName).toBe('Bakker');
		expect(values.notes).toBe('');
		expect(values.duration).toBe(30);
	});

	it('uses empty defaults when signup request is missing', () => {
		const values = getScheduleTrialLessonResetValues(null);
		expect(values.studentEmail).toBe('');
		expect(values.studentFirstName).toBe('');
		expect(values.studentLastName).toBe('');
		expect(values.fromDate).toBe(todayPlus(1));
		expect(values.toDate).toBe(todayPlus(30));
	});

	it('applies trial_lessons horizon and duration from settings', () => {
		const values = getScheduleTrialLessonResetValues(null, {
			horizon_days: 14,
			default_duration_minutes: 45,
		});
		expect(values.fromDate).toBe(todayPlus(1));
		expect(values.toDate).toBe(todayPlus(14));
		expect(values.duration).toBe(45);
	});
});

describe('groupFreeSlotsByDate', () => {
	it('returns empty map when availability is empty', () => {
		expect(groupFreeSlotsByDate('2026-09-01', '2026-09-30', 30, new Map(), new Map(), new Map()).size).toBe(0);
	});
});
