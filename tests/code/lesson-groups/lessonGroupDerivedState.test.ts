import { describe, expect, it } from 'bun:test';
import {
	canProceedFromLessonGroupStep,
	teacherStepCanProceed,
} from '../../../src/components/lesson-groups/wizard/lessonGroupDerivedState';
import { LGStep } from '../../../src/components/lesson-groups/wizard/lessonGroupWizardTypes';
import type { SlotWithStatus } from '../../../src/lib/agreementSlots';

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

function baseInput(overrides: Partial<Parameters<typeof canProceedFromLessonGroupStep>[0]> = {}) {
	return {
		step: LGStep.Basics,
		lessonTypeId: 'lt-1',
		lessonFormId: 'off-1',
		lessonFormOptionId: 'opt-1',
		durationMinutes: 45,
		startDate: '2026-09-01',
		endDate: '2027-07-31',
		teacherUserId: 'teacher-1',
		slot: freeSlot(),
		memberIds: ['student-1'],
		maxParticipants: 2,
		emptyClassPolicy: 'close' as const,
		isEditMode: false,
		...overrides,
	};
}

describe('canProceedFromLessonGroupStep', () => {
	it('requires offering and option on the basics step', () => {
		expect(canProceedFromLessonGroupStep(baseInput({ lessonFormId: null }))).toBe(false);
		expect(canProceedFromLessonGroupStep(baseInput({ lessonFormOptionId: null }))).toBe(false);
		expect(canProceedFromLessonGroupStep(baseInput({ endDate: '2026-08-01' }))).toBe(false);
		expect(canProceedFromLessonGroupStep(baseInput({ endDate: '' }))).toBe(true);
		expect(canProceedFromLessonGroupStep(baseInput())).toBe(true);
	});

	it('requires teacher and a selectable slot on the teacher step', () => {
		expect(
			canProceedFromLessonGroupStep(
				baseInput({
					step: LGStep.Teacher,
					teacherUserId: null,
				}),
			),
		).toBe(false);
		expect(
			canProceedFromLessonGroupStep(
				baseInput({
					step: LGStep.Teacher,
					slot: freeSlot({ status: 'occupied' }),
				}),
			),
		).toBe(false);
		expect(canProceedFromLessonGroupStep(baseInput({ step: LGStep.Teacher }))).toBe(true);
	});

	it('blocks create when a close-policy class has no seats', () => {
		expect(
			canProceedFromLessonGroupStep(
				baseInput({
					step: LGStep.Members,
					memberIds: [],
					emptyClassPolicy: 'close',
				}),
			),
		).toBe(false);
	});

	it('allows an empty keep-policy class', () => {
		expect(
			canProceedFromLessonGroupStep(
				baseInput({
					step: LGStep.Members,
					memberIds: [],
					emptyClassPolicy: 'keep',
				}),
			),
		).toBe(true);
	});

	it('rejects more members than max seats', () => {
		expect(
			canProceedFromLessonGroupStep(
				baseInput({
					step: LGStep.Members,
					memberIds: ['s1', 's2', 's3'],
					maxParticipants: 2,
				}),
			),
		).toBe(false);
	});
});

describe('teacherStepCanProceed', () => {
	it('requires a teacher and a free slot', () => {
		expect(teacherStepCanProceed('teacher-1', freeSlot())).toBe(true);
		expect(teacherStepCanProceed(null, freeSlot())).toBe(false);
		expect(teacherStepCanProceed('teacher-1', freeSlot({ status: 'occupied' }))).toBe(false);
	});
});
