import { describe, expect, it } from 'bun:test';
import type { FreeSlotForTeacher } from '../../../src/lib/agreementSlots';
import {
	buildScheduleTrialLessonPayload,
	canSubmitScheduleTrialLesson,
	getScheduleTrialLessonErrorMessage,
	getScheduleTrialLessonResetValues,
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
	it('requires a slot and lesson type for signup scheduling', () => {
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: true,
				lessonTypeId: 'lt-1',
				selectedStudentUserId: null,
				selected: null,
			}),
		).toBe(false);
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: true,
				lessonTypeId: null,
				selectedStudentUserId: null,
				selected: selectedSlot,
			}),
		).toBe(false);
		expect(
			canSubmitScheduleTrialLesson({
				hasSignupRequest: true,
				lessonTypeId: 'lt-1',
				selectedStudentUserId: null,
				selected: selectedSlot,
			}),
		).toBe(true);
	});

	it('requires lesson type and student for standalone scheduling', () => {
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
	it('prefills student, notes, and lesson type from the signup request', () => {
		const values = getScheduleTrialLessonResetValues({
			email: 'anna@example.com',
			first_name: 'Anna',
			last_name: 'Bakker',
			notes: 'Wil graag maandag',
			lesson_type_id: 'lt-1',
		});
		expect(values.studentEmail).toBe('anna@example.com');
		expect(values.studentFirstName).toBe('Anna');
		expect(values.studentLastName).toBe('Bakker');
		expect(values.notes).toBe('Wil graag maandag');
		expect(values.lessonTypeId).toBe('lt-1');
	});

	it('applies trial_lessons horizon and duration from settings', () => {
		const values = getScheduleTrialLessonResetValues(null, {
			horizon_days: 14,
			default_duration_minutes: 45,
		});
		expect(values.fromDate).toBe(todayPlus(1));
		expect(values.toDate).toBe(todayPlus(14));
		expect(values.duration).toBe(45);
		expect(values.notes).toBe('');
		expect(values.lessonTypeId).toBeNull();
	});
});
