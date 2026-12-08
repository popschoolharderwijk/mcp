import { describe, expect, it } from 'bun:test';
import { isWizardNextEnabled, isWizardSaveDisabled } from '../../../src/components/agreements/WizardNavigation';
import type { SlotWithStatus } from '../../../src/lib/agreementSlots';

const freeSlot = {
	day_of_week: 1,
	start_time: '09:00',
	end_time: '09:30',
	status: 'free',
	totalOccurrences: 1,
	occupiedOccurrences: 0,
} as SlotWithStatus;

describe('isWizardSaveDisabled', () => {
	it('disables save without a slot', () => {
		expect(
			isWizardSaveDisabled({
				slot: null,
				saving: false,
				isTeacherOwnStudent: false,
			}),
		).toBe(true);
	});

	it('disables save for occupied slots', () => {
		expect(
			isWizardSaveDisabled({
				slot: { ...freeSlot, status: 'occupied' },
				saving: false,
				isTeacherOwnStudent: false,
			}),
		).toBe(true);
	});

	it('disables save when teacher is own student', () => {
		expect(
			isWizardSaveDisabled({
				slot: freeSlot,
				saving: false,
				isTeacherOwnStudent: true,
			}),
		).toBe(true);
	});

	it('enables save when all requirements are met', () => {
		expect(
			isWizardSaveDisabled({
				slot: freeSlot,
				saving: false,
				isTeacherOwnStudent: false,
			}),
		).toBe(false);
	});
});

describe('isWizardNextEnabled', () => {
	it('allows next when revisiting an earlier step', () => {
		expect(isWizardNextEnabled(1, 3, false)).toBe(true);
	});

	it('requires stepCanProceed on the current highest step', () => {
		expect(isWizardNextEnabled(3, 3, false)).toBe(false);
		expect(isWizardNextEnabled(3, 3, true)).toBe(true);
	});
});
