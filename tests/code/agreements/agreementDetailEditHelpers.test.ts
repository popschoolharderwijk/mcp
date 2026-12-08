import { describe, expect, it } from 'bun:test';
import type { SlotWithStatus } from '../../../src/lib/agreementSlots';
import {
	agreementLessonOptionEditBlockedReason,
	buildAgreementTeacherSlotUpdatePayload,
	canInlineEditAgreementFields,
	canInlineEditAgreementLessonOption,
	canSaveAgreementPeriod,
	canSaveAgreementTeacherSlot,
	hasAgreementLessonOptionChanged,
	hasAgreementPeriodChanged,
	isAgreementPeriodRangeValid,
	syncAgreementSlotWithLoadedSlots,
} from '../../../src/lib/agreements/agreementDetailEditHelpers';

function slot(
	partial: Partial<SlotWithStatus> & Pick<SlotWithStatus, 'day_of_week' | 'start_time' | 'status'>,
): SlotWithStatus {
	return {
		end_time: partial.end_time ?? partial.start_time,
		totalOccurrences: partial.totalOccurrences ?? 1,
		occupiedOccurrences: partial.occupiedOccurrences ?? 0,
		roomName: partial.roomName ?? null,
		...partial,
	};
}

describe('agreementDetailEditHelpers', () => {
	it('detects when the lesson option differs from the agreement', () => {
		expect(
			hasAgreementLessonOptionChanged(
				{ duration_minutes: 45, frequency: 'weekly', price_per_lesson: 45 },
				{ duration_minutes: 45, frequency: 'weekly', price_per_lesson: 45 },
			),
		).toBe(false);
		expect(
			hasAgreementLessonOptionChanged(
				{ duration_minutes: 45, frequency: 'weekly', price_per_lesson: 45 },
				{ duration_minutes: 60, frequency: 'weekly', price_per_lesson: 60 },
			),
		).toBe(true);
	});

	it('normalizes teacher-slot start time in the update payload', () => {
		expect(
			buildAgreementTeacherSlotUpdatePayload({
				teacherUserId: 'teacher-1',
				slot: slot({ day_of_week: 1, start_time: '14:00', status: 'free' }),
			}),
		).toEqual({
			teacher_user_id: 'teacher-1',
			day_of_week: 1,
			start_time: '14:00:00',
		});
	});

	it('blocks teacher-slot save without a changed free or partial slot', () => {
		const agreement = {
			teacher_user_id: 'teacher-1',
			day_of_week: 1,
			start_time: '14:00:00',
		};
		expect(
			canSaveAgreementTeacherSlot({
				teacherUserId: 'teacher-1',
				slot: null,
				isTeacherOwnStudent: false,
				agreement,
			}),
		).toBe(false);
		expect(
			canSaveAgreementTeacherSlot({
				teacherUserId: 'teacher-1',
				slot: slot({ day_of_week: 1, start_time: '14:00:00', status: 'occupied' }),
				isTeacherOwnStudent: false,
				agreement,
			}),
		).toBe(false);
		expect(
			canSaveAgreementTeacherSlot({
				teacherUserId: 'teacher-1',
				slot: slot({ day_of_week: 1, start_time: '14:00:00', status: 'partial' }),
				isTeacherOwnStudent: true,
				agreement,
			}),
		).toBe(false);
		expect(
			canSaveAgreementTeacherSlot({
				teacherUserId: 'teacher-1',
				slot: slot({ day_of_week: 1, start_time: '14:00:00', status: 'partial' }),
				isTeacherOwnStudent: false,
				agreement,
			}),
		).toBe(false);
		expect(
			canSaveAgreementTeacherSlot({
				teacherUserId: 'teacher-2',
				slot: slot({ day_of_week: 1, start_time: '14:00:00', status: 'partial' }),
				isTeacherOwnStudent: false,
				agreement,
			}),
		).toBe(true);
	});

	it('replaces the selected slot with the matching loaded grid row', () => {
		const selected = slot({ day_of_week: 1, start_time: '14:00:00', status: 'free' });
		const loaded = slot({
			day_of_week: 1,
			start_time: '14:00',
			status: 'partial',
			totalOccurrences: 10,
			occupiedOccurrences: 2,
			roomName: 'Studio A',
		});
		expect(syncAgreementSlotWithLoadedSlots([loaded], selected)).toEqual(loaded);
	});

	it('requires a complete ordered period range before save', () => {
		expect(isAgreementPeriodRangeValid({ startDate: '', endDate: '2027-06-08' })).toBe(false);
		expect(isAgreementPeriodRangeValid({ startDate: '2026-10-24', endDate: '' })).toBe(false);
		expect(isAgreementPeriodRangeValid({ startDate: '2027-06-08', endDate: '2026-10-24' })).toBe(false);
		expect(isAgreementPeriodRangeValid({ startDate: '2026-10-24', endDate: '2026-10-24' })).toBe(true);
		expect(isAgreementPeriodRangeValid({ startDate: '2026-10-24', endDate: '2027-06-08' })).toBe(true);
	});

	it('only enables period save when the range is valid and changed', () => {
		const agreement = { start_date: '2026-10-24', end_date: '2027-06-08', stripe_schedule_id: null };
		expect(
			hasAgreementPeriodChanged(agreement, {
				startDate: '2026-10-24',
				endDate: '2027-06-08',
			}),
		).toBe(false);
		expect(
			canSaveAgreementPeriod(agreement, {
				startDate: '2026-10-24',
				endDate: '2027-06-08',
			}),
		).toBe(false);
		expect(
			canSaveAgreementPeriod(agreement, {
				startDate: '2026-11-01',
				endDate: '2027-06-08',
			}),
		).toBe(true);
		expect(
			canSaveAgreementPeriod(agreement, {
				startDate: '2026-11-01',
				endDate: '',
			}),
		).toBe(false);
	});

	it('blocks start-date changes when a Stripe schedule is linked', () => {
		const agreement = {
			start_date: '2026-10-24',
			end_date: '2027-06-08',
			stripe_schedule_id: 'sub_sched_1',
		};
		expect(
			canSaveAgreementPeriod(agreement, {
				startDate: '2026-11-01',
				endDate: '2027-06-08',
			}),
		).toBe(false);
		expect(
			canSaveAgreementPeriod(agreement, {
				startDate: '2026-10-24',
				endDate: '2027-07-01',
			}),
		).toBe(true);
	});

	it('allows inline edits only for privileged non-duo non-group agreements', () => {
		const solo = { duo_pair_id: null, lesson_group_id: null, stripe_schedule_id: null };
		expect(canInlineEditAgreementFields(solo, true)).toBe(true);
		expect(canInlineEditAgreementFields(solo, false)).toBe(false);
		expect(canInlineEditAgreementFields({ ...solo, duo_pair_id: 'duo-1' }, true)).toBe(false);
		expect(canInlineEditAgreementFields({ ...solo, lesson_group_id: 'group-1' }, true)).toBe(false);
		expect(canInlineEditAgreementLessonOption(solo, true)).toBe(true);
		expect(canInlineEditAgreementLessonOption(solo, false)).toBe(false);
		expect(canInlineEditAgreementLessonOption({ ...solo, stripe_schedule_id: 'sub_sched_1' }, true)).toBe(false);
	});

	it('explains why lesson option edits are blocked', () => {
		const solo = { duo_pair_id: null, lesson_group_id: null, stripe_schedule_id: null };
		expect(agreementLessonOptionEditBlockedReason(solo)).toBeNull();
		expect(agreementLessonOptionEditBlockedReason({ ...solo, duo_pair_id: 'duo-1' })).toBe(
			'Lestype kan niet worden gewijzigd bij een duo-overeenkomst.',
		);
		expect(agreementLessonOptionEditBlockedReason({ ...solo, lesson_group_id: 'group-1' })).toBe(
			'Lestype kan niet worden gewijzigd bij een groepsles.',
		);
		expect(agreementLessonOptionEditBlockedReason({ ...solo, stripe_schedule_id: 'sub_sched_1' })).toBe(
			'Lestype kan niet worden gewijzigd door de gekoppelde Stripe-facturering.',
		);
	});
});
