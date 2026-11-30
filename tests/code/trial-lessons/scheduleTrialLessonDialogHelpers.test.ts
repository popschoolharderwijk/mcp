import { describe, expect, it } from 'bun:test';
import {
	buildScheduleTrialLessonDialogView,
	resolveTrialDialogLessonTypeId,
} from '../../../src/lib/trial-lessons/scheduleTrialLessonDialogHelpers';

describe('resolveTrialDialogLessonTypeId', () => {
	it('prefers the signup request lesson type over the form value', () => {
		expect(resolveTrialDialogLessonTypeId({ lesson_type_id: 'lt-signup' }, 'lt-form')).toBe('lt-signup');
	});

	it('uses the form lesson type when there is no signup request', () => {
		expect(resolveTrialDialogLessonTypeId(null, 'lt-form')).toBe('lt-form');
	});
});

describe('buildScheduleTrialLessonDialogView', () => {
	it('builds dialog view state from form and slot maps', () => {
		const setSubmitting = () => undefined;
		const onOpenChange = () => undefined;
		const onScheduled = () => undefined;
		const view = buildScheduleTrialLessonDialogView({
			open: true,
			signupRequest: {
				id: 'request-1',
				email: 'anna@example.com',
				lesson_type_id: 'lesson-1',
				lesson_type_option_id: 'option-1',
				first_name: 'Anna',
				last_name: 'Leerling',
			},
			onOpenChange,
			onScheduled,
			form: {
				duration: 60,
				notes: 'Note',
				studentEmail: 'anna@example.com',
				studentFirstName: 'Anna',
				studentLastName: 'Leerling',
				selected: {
					date: '2026-09-07',
					day_of_week: 1,
					start_time: '14:00:00',
					end_time: '15:00:00',
					teacher_user_id: 'teacher-1',
					room_name: 'Studio',
				},
				setSubmitting,
				submitting: false,
			} as never,
			slotMaps: {
				teachers: new Map([
					['teacher-1', { userId: 'teacher-1', firstName: 'Piet', lastName: 'Docent', avatarUrl: null }],
				]),
				loading: false,
				reloadSlots: () => undefined,
			} as never,
			slotsGroupedByDate: new Map(),
		});

		expect(view.teachers.size).toBe(1);
		expect(view.loading).toBe(false);
		expect(typeof view.handleSubmit).toBe('function');
	});
});
