import { describe, expect, it } from 'bun:test';
import { WizardStep } from '../../../src/components/agreements/WizardStepIndicator';
import {
	buildSelectedLessonType,
	buildSelectedTeacher,
	canProceedFromStep,
	isDuoLessonType,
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

function baseForm(overrides: Partial<WizardFormState> = {}): WizardFormState {
	return {
		studentUserId: 'stu-1',
		user: null,
		lessonTypeId: 'lt-1',
		selectedOptionSnapshot: { duration_minutes: 45, frequency: 'weekly', price_per_lesson: 25 },
		startDate: '2026-09-01',
		endDate: '2027-07-31',
		teacherUserId: 'tea-1',
		slot: freeSlot(),
		partnerStudentUserId: null,
		partnerUser: null,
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
		const matched = { id: 'lt-2', name: 'Gitaar', icon: 'guitar', color: '#ff0000', is_duo_lesson: false };
		const snapshot = { duration_minutes: 45, frequency: 'biweekly' as const, price_per_lesson: 28 };
		expect(buildSelectedLessonType(matched, snapshot)).toEqual({
			id: 'lt-2',
			name: 'Gitaar',
			icon: 'guitar',
			color: '#ff0000',
			duration_minutes: 45,
			frequency: 'biweekly',
			price_per_lesson: 28,
		});
	});

	it('returns undefined when matched type or snapshot is missing', () => {
		const matched = { id: 'lt-2', name: 'Gitaar', icon: 'guitar', color: '#ff0000', is_duo_lesson: false };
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

describe('isDuoLessonType', () => {
	it('returns true when the selected lesson type is a duo lesson', () => {
		const lessonTypes = [
			{ id: 'lt-solo', name: 'Solo', icon: 'x', color: '#000', is_duo_lesson: false },
			{ id: 'lt-duo', name: 'Duo', icon: 'x', color: '#000', is_duo_lesson: true },
		];
		expect(isDuoLessonType(lessonTypes, 'lt-duo')).toBe(true);
	});

	it('returns false when the selected lesson type is not a duo lesson', () => {
		const lessonTypes = [{ id: 'lt-solo', name: 'Solo', icon: 'x', color: '#000', is_duo_lesson: false }];
		expect(isDuoLessonType(lessonTypes, 'lt-solo')).toBe(false);
		expect(isDuoLessonType(lessonTypes, null)).toBe(false);
	});
});

describe('canProceedFromStep', () => {
	it('requires student, lesson type, and option snapshot on the user step', () => {
		const form = baseForm();
		expect(canProceedFromStep(WizardStep.User, form, false, false)).toBe(true);
		expect(canProceedFromStep(WizardStep.User, baseForm({ studentUserId: null }), false, false)).toBe(false);
		expect(canProceedFromStep(WizardStep.User, baseForm({ selectedOptionSnapshot: null }), false, false)).toBe(
			false,
		);
	});

	it('requires a distinct partner on the user step for duo lessons', () => {
		const form = baseForm({ partnerStudentUserId: 'stu-2' });
		expect(canProceedFromStep(WizardStep.User, form, true, false)).toBe(true);
		expect(canProceedFromStep(WizardStep.User, baseForm({ partnerStudentUserId: 'stu-1' }), true, false)).toBe(
			false,
		);
		expect(canProceedFromStep(WizardStep.User, baseForm({ partnerStudentUserId: null }), true, false)).toBe(false);
	});

	it('requires a valid date range on the period step', () => {
		expect(canProceedFromStep(WizardStep.Period, baseForm(), false, false)).toBe(true);
		expect(canProceedFromStep(WizardStep.Period, baseForm({ endDate: '2026-08-01' }), false, false)).toBe(false);
		expect(canProceedFromStep(WizardStep.Period, baseForm({ startDate: '' }), false, false)).toBe(false);
	});

	it('requires a free slot and disallows teacher-own-student on the teacher step', () => {
		expect(canProceedFromStep(WizardStep.TeacherSlot, baseForm(), false, false)).toBe(true);
		expect(
			canProceedFromStep(
				WizardStep.TeacherSlot,
				baseForm({ slot: freeSlot({ status: 'occupied' }) }),
				false,
				false,
			),
		).toBe(false);
		expect(canProceedFromStep(WizardStep.TeacherSlot, baseForm({ slot: null }), false, false)).toBe(false);
		expect(canProceedFromStep(WizardStep.TeacherSlot, baseForm(), false, true)).toBe(false);
	});

	it('always allows proceeding from the confirm step', () => {
		expect(canProceedFromStep(WizardStep.Confirm, baseForm(), false, false)).toBe(true);
	});
});
