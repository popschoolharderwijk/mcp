import { describe, expect, it } from 'bun:test';
import type { AgendaEventFormPermissions } from '../../../src/components/agenda/agenda-event-form-types';
import { hasLeftFooterActions, isSubmitDisabled } from '../../../src/lib/agenda/agendaEventFormFooterHelpers';

const basePermissions: AgendaEventFormPermissions = {
	isManualEvent: false,
	isLessonEvent: true,
	isLessonGroupEvent: false,
	isProjectEvent: false,
	isRecurringEvent: true,
	isCancelledEvent: false,
	canDelete: true,
	canRevert: false,
	canCancelLesson: true,
	isTrialEvent: false,
	canMarkTrialGiven: false,
};

describe('hasLeftFooterActions', () => {
	it('returns true when delete is allowed', () => {
		expect(hasLeftFooterActions({ ...basePermissions, canCancelLesson: false, canDelete: true })).toBe(true);
	});

	it('returns false when no left actions are allowed', () => {
		expect(
			hasLeftFooterActions({
				...basePermissions,
				canDelete: false,
				canCancelLesson: false,
				canMarkTrialGiven: false,
			}),
		).toBe(false);
	});
});

describe('isSubmitDisabled', () => {
	it('disables submit while saving', () => {
		expect(
			isSubmitDisabled(
				{
					saving: true,
					reverting: false,
					isCancelling: false,
					isMarkingTrialGiven: false,
					hasChanges: true,
					isEditing: true,
				},
				false,
			),
		).toBe(true);
	});

	it('disables submit when editing without changes', () => {
		expect(
			isSubmitDisabled(
				{
					saving: false,
					reverting: false,
					isCancelling: false,
					isMarkingTrialGiven: false,
					hasChanges: false,
					isEditing: true,
				},
				false,
			),
		).toBe(true);
	});

	it('allows submit when editing with changes and not busy', () => {
		expect(
			isSubmitDisabled(
				{
					saving: false,
					reverting: false,
					isCancelling: false,
					isMarkingTrialGiven: false,
					hasChanges: true,
					isEditing: true,
				},
				false,
			),
		).toBe(false);
	});

	it('disables submit for cancelled events even with changes', () => {
		expect(
			isSubmitDisabled(
				{
					saving: false,
					reverting: false,
					isCancelling: false,
					isMarkingTrialGiven: false,
					hasChanges: true,
					isEditing: true,
				},
				true,
			),
		).toBe(true);
	});
});
