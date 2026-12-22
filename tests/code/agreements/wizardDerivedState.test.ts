import { describe, expect, it } from 'bun:test';
import { WizardStep } from '../../../src/components/agreements/WizardStepIndicator';
import {
	buildSelectedLessonType,
	buildSelectedTeacher,
	canProceedFromStep,
	shouldJoinExistingClass,
} from '../../../src/components/agreements/wizard/wizardDerivedState';
import type { WizardFormState } from '../../../src/components/agreements/wizard/wizardFormTypes';
import type { SlotWithStatus } from '../../../src/lib/agreementSlots';
import type { WizardTeacherInfo } from '../../../src/types/lesson-agreements';

function freeSlot(overrides: Partial<SlotWithStatus> = {}): SlotWithStatus {
	return {
		day_of_week: 1,
		start_time: '09:00',
		end_time: '10:00',
		status: 'free',
		totalOccurrences: 10,
		occupiedOccurrences: 0,
		...overrides,
	};
}

function optionSnapshot() {
	return {
		id: 'opt-1',
		offering_id: 'off-1',
		duration_minutes: 45,
		frequency: 'weekly' as const,
		price_youth_cents: 2000,
		price_adult_cents: 2500,
	};
}

function baseForm(overrides: Partial<WizardFormState> = {}): WizardFormState {
	return {
		studentUserId: 'stu-1',
		user: null,
		studentUserIds: ['stu-1'],
		students: [],
		lessonTypeId: 'lt-1',
		offeringId: 'off-1',
		offeringOptionId: 'opt-1',
		scheduledClassId: null,
		selectedOptionSnapshot: optionSnapshot(),
		startDate: '2026-09-01',
		endDate: '2027-07-31',
		teacherUserId: 'tea-1',
		slot: freeSlot(),
		roomId: null,
		partnerStudentUserId: null,
		...overrides,
	};
}

const teacherFromList: WizardTeacherInfo = {
	id: 'tea-1',
	userId: 'tea-1',
	firstName: 'Piet',
	lastName: 'Docent',
	email: 'piet@example.com',
	avatarUrl: null,
};

describe('buildSelectedLessonType', () => {
	it('returns lesson type from matched type and option snapshot when creating', () => {
		const matched = { id: 'lt-2', name: 'Gitaar', icon: 'guitar', color: '#ff0000' };
		const snapshot = {
			id: 'opt-2',
			offering_id: 'off-2',
			duration_minutes: 45,
			frequency: 'biweekly' as const,
			price_youth_cents: 2200,
			price_adult_cents: 2800,
		};
		expect(buildSelectedLessonType(matched, snapshot)).toEqual({
			id: 'lt-2',
			name: 'Gitaar',
			icon: 'guitar',
			color: '#ff0000',
			duration_minutes: 45,
			frequency: 'biweekly',
			price_youth_cents: 2200,
			price_adult_cents: 2800,
		});
	});

	it('returns undefined when matched type or snapshot is missing', () => {
		const matched = { id: 'lt-2', name: 'Gitaar', icon: 'guitar', color: '#ff0000' };
		expect(buildSelectedLessonType(matched, null)).toBeUndefined();
		expect(buildSelectedLessonType(undefined, null)).toBeUndefined();
	});
});

describe('buildSelectedTeacher', () => {
	it('returns the teacher from the loaded teachers list', () => {
		const teachers = [teacherFromList, { ...teacherFromList, id: 'tea-2', userId: 'tea-2' }];
		expect(buildSelectedTeacher(teachers, 'tea-1')).toEqual(teacherFromList);
	});

	it('returns undefined when the teacher is not in the list', () => {
		expect(buildSelectedTeacher([], 'tea-1')).toBeUndefined();
	});
});

describe('shouldJoinExistingClass', () => {
	it('joins when signup policy is join_class and joinable classes exist', () => {
		expect(
			shouldJoinExistingClass(
				{
					id: 'off-1',
					lesson_type_id: 'lt-1',
					name: 'Band',
					payment_mode: 'one_off',
					min_participants: 6,
					max_participants: 10,
					event_mode: 'fixed_series',
					signup_policy: 'join_class',
					min_age: null,
					max_age: null,
					empty_class_policy: 'keep',
					series_lesson_count: 8,
				},
				2,
				null,
			),
		).toBe(true);
	});

	it('creates a class when no joinable class is available', () => {
		expect(
			shouldJoinExistingClass(
				{
					id: 'off-1',
					lesson_type_id: 'lt-1',
					name: '1-op-1',
					payment_mode: 'subscription',
					min_participants: 1,
					max_participants: 1,
					event_mode: 'recurring',
					signup_policy: 'staff_assigned',
					min_age: null,
					max_age: null,
					empty_class_policy: 'close',
					series_lesson_count: null,
				},
				0,
				null,
			),
		).toBe(false);
	});
});

describe('canProceedFromStep', () => {
	it('requires student, lesson type, offering, and option on the user step', () => {
		expect(canProceedFromStep(WizardStep.User, baseForm(), 1, false, false)).toBe(true);
		expect(
			canProceedFromStep(WizardStep.User, baseForm({ studentUserId: null, studentUserIds: [] }), 1, false, false),
		).toBe(false);
		expect(
			canProceedFromStep(
				WizardStep.User,
				baseForm({ selectedOptionSnapshot: null, offeringOptionId: null }),
				1,
				false,
				false,
			),
		).toBe(false);
	});

	it('allows up to max students when max is at least 2', () => {
		expect(
			canProceedFromStep(WizardStep.User, baseForm({ studentUserIds: ['stu-1', 'stu-2'] }), 2, false, false),
		).toBe(true);
		expect(
			canProceedFromStep(
				WizardStep.User,
				baseForm({ studentUserIds: ['stu-1', 'stu-2', 'stu-3'] }),
				2,
				false,
				false,
			),
		).toBe(false);
	});

	it('requires a selected class when joining an existing class', () => {
		expect(canProceedFromStep(WizardStep.User, baseForm({ scheduledClassId: 'cls-1' }), 10, true, false)).toBe(
			true,
		);
		expect(canProceedFromStep(WizardStep.User, baseForm(), 10, true, false)).toBe(false);
	});

	it('requires a valid date range on the period step', () => {
		expect(canProceedFromStep(WizardStep.Period, baseForm(), 1, false, false)).toBe(true);
		expect(canProceedFromStep(WizardStep.Period, baseForm({ endDate: '2026-08-01' }), 1, false, false)).toBe(false);
		expect(canProceedFromStep(WizardStep.Period, baseForm({ startDate: '' }), 1, false, false)).toBe(false);
	});

	it('requires a free slot and disallows teacher-own-student on the teacher step', () => {
		expect(canProceedFromStep(WizardStep.TeacherSlot, baseForm(), 1, false, false)).toBe(true);
		expect(
			canProceedFromStep(
				WizardStep.TeacherSlot,
				baseForm({ slot: freeSlot({ status: 'occupied' }) }),
				1,
				false,
				false,
			),
		).toBe(false);
		expect(canProceedFromStep(WizardStep.TeacherSlot, baseForm({ slot: null }), 1, false, false)).toBe(false);
		expect(canProceedFromStep(WizardStep.TeacherSlot, baseForm(), 1, false, true)).toBe(false);
	});

	it('always allows proceeding from the confirm step', () => {
		expect(canProceedFromStep(WizardStep.Confirm, baseForm(), 1, false, false)).toBe(true);
	});
});
