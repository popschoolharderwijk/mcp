import type { AgendaEventFormPermissions } from '@/components/agenda/agenda-event-form-types';

export interface AgendaEventFormLeftActionVisibility {
	showDelete: boolean;
	showCancelLesson: boolean;
	showRestoreLesson: boolean;
	showMarkTrialGiven: boolean;
}

export function resolveAgendaEventFormLeftActionVisibility(
	permissions: AgendaEventFormPermissions,
	hasOpenCancelConfirm: boolean,
	hasCancelLesson: boolean,
	hasMarkTrialGiven: boolean,
): AgendaEventFormLeftActionVisibility {
	const { canDelete, canCancelLesson, canMarkTrialGiven, isCancelledEvent } = permissions;

	return {
		showDelete: canDelete,
		showCancelLesson: canCancelLesson && !isCancelledEvent && hasOpenCancelConfirm,
		showRestoreLesson: canCancelLesson && isCancelledEvent && hasCancelLesson,
		showMarkTrialGiven: canMarkTrialGiven && hasMarkTrialGiven,
	};
}
