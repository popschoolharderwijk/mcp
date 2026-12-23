import { describe, expect, it } from 'bun:test';
import {
	agreementEndDateForRemoval,
	buildScheduledClassInsertPayload,
	normalizeLessonGroupStartTime,
} from '../../../src/components/lesson-groups/wizard/lessonGroupSaveHelpers';

describe('normalizeLessonGroupStartTime', () => {
	it('adds seconds when missing', () => {
		expect(normalizeLessonGroupStartTime('14:30')).toBe('14:30:00');
	});

	it('keeps existing time format unchanged', () => {
		expect(normalizeLessonGroupStartTime('14:30:00')).toBe('14:30:00');
	});
});

describe('agreementEndDateForRemoval', () => {
	it('ends the agreement yesterday when the start date is earlier', () => {
		expect(agreementEndDateForRemoval('2026-09-01', '2026-10-15')).toBe('2026-10-14');
	});

	it('keeps the start date when the agreement has not started yet', () => {
		expect(agreementEndDateForRemoval('2026-10-15', '2026-10-15')).toBe('2026-10-15');
	});
});

describe('buildScheduledClassInsertPayload', () => {
	it('creates the class as forming and copies the frozen catalog snapshot', () => {
		expect(
			buildScheduledClassInsertPayload(
				{
					lessonTypeId: 'lt-1',
					lessonFormId: 'off-1',
					lessonFormOptionId: 'opt-1',
					durationMinutes: 45,
					frequency: 'weekly',
					priceYouthCents: 2500,
					priceAdultCents: 3000,
					startDate: '2026-09-01',
					endDate: '',
					teacherUserId: 'teacher-1',
					slot: null,
					roomId: 'room-1',
					memberIds: [],
				},
				{
					day_of_week: 1,
					start_time: '14:30:00',
					end_time: '15:15:00',
					status: 'free',
					totalOccurrences: 10,
					occupiedOccurrences: 0,
				},
				'14:30:00',
				{
					duration_minutes: 45,
					frequency: 'weekly',
					price_youth_cents: 2500,
					price_adult_cents: 3000,
					empty_class_policy: 'keep',
					min_participants: 2,
					max_participants: 2,
					min_age: null,
					max_age: null,
					lesson_type_id: 'lt-1',
				},
			),
		).toEqual({
			lesson_type_id: 'lt-1',
			lesson_form_id: 'off-1',
			lesson_form_option_id: 'opt-1',
			teacher_user_id: 'teacher-1',
			day_of_week: 1,
			start_time: '14:30:00',
			start_date: '2026-09-01',
			end_date: null,
			duration_minutes: 45,
			frequency: 'weekly',
			price_youth_cents: 2500,
			price_adult_cents: 3000,
			empty_class_policy: 'keep',
			min_participants: 2,
			max_participants: 2,
			min_age: null,
			max_age: null,
			room_id: 'room-1',
			class_status: 'forming',
		});
	});
});
