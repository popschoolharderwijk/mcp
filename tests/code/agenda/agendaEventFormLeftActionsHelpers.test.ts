import { describe, expect, it } from 'bun:test';
import type { AgendaEventFormPermissions } from '../../../src/components/agenda/agenda-event-form-types';
import { resolveAgendaEventFormLeftActionVisibility } from '../../../src/lib/agenda/agendaEventFormLeftActionsHelpers';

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

describe('resolveAgendaEventFormLeftActionVisibility', () => {
	it('shows delete when delete is allowed', () => {
		expect(
			resolveAgendaEventFormLeftActionVisibility({ ...basePermissions, canDelete: true }, true, true, true)
				.showDelete,
		).toBe(true);
	});

	it('shows cancel lesson for active cancellable events', () => {
		expect(
			resolveAgendaEventFormLeftActionVisibility(
				{ ...basePermissions, isCancelledEvent: false, canCancelLesson: true },
				true,
				false,
				false,
			).showCancelLesson,
		).toBe(true);
	});

	it('shows restore lesson for cancelled events', () => {
		expect(
			resolveAgendaEventFormLeftActionVisibility(
				{ ...basePermissions, isCancelledEvent: true, canCancelLesson: true },
				false,
				true,
				false,
			).showRestoreLesson,
		).toBe(true);
	});

	it('shows mark trial given when allowed and handler exists', () => {
		expect(
			resolveAgendaEventFormLeftActionVisibility(
				{ ...basePermissions, canMarkTrialGiven: true },
				false,
				false,
				true,
			).showMarkTrialGiven,
		).toBe(true);
	});

	it('hides all actions when permissions are disabled', () => {
		expect(
			resolveAgendaEventFormLeftActionVisibility(
				{
					...basePermissions,
					canDelete: false,
					canCancelLesson: false,
					canMarkTrialGiven: false,
				},
				true,
				true,
				true,
			),
		).toEqual({
			showDelete: false,
			showCancelLesson: false,
			showRestoreLesson: false,
			showMarkTrialGiven: false,
		});
	});
});
