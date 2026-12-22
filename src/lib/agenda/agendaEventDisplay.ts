import type { ReactNode } from 'react';
import type { CalendarEventResource } from '@/components/agenda/types';
import { agendaDefaultForegroundClass, resolveAgendaDefaultKind } from '@/lib/agenda/agenda-default-style-vars';
import { isLightColor } from '@/lib/color/color-utils';
import { formatTimeFromDate } from '@/lib/time/time-format';
import { classCapacityLabel } from '@/types/lesson-agreements';

export type AgendaEventIconType = 'trial' | 'project' | 'group' | 'duo' | 'lesson' | 'multi_participant' | null;

interface AgendaEventTypeFlags {
	isGroupClass: boolean;
	isLessonEvent: boolean;
	isProjectEvent: boolean;
	isTrialEvent: boolean;
	isDuoLesson: boolean;
	hasMultipleParticipants: boolean;
}

export function getAgendaEventDisplayTitle(view: string, start: Date | undefined, title: ReactNode): ReactNode {
	if (view === 'month' && start) {
		return `${formatTimeFromDate(start)} ${title}`;
	}
	return title;
}

export function getAgendaEventIconColorClass(
	color: string | null | undefined,
	lessonTypeColor: string | null,
	resource: CalendarEventResource,
	view?: string,
): string {
	// List agenda has no colored event chrome; use theme foreground so icons stay readable in light and dark.
	if (view === 'agenda') return 'text-muted-foreground';

	const customColor = color || lessonTypeColor;
	if (customColor) {
		return isLightColor(customColor) ? 'text-gray-900' : 'text-white';
	}
	const kind = resolveAgendaDefaultKind(resource) ?? 'lesson';
	return agendaDefaultForegroundClass(kind);
}

export function buildAgendaEventTypeFlags(resource: CalendarEventResource): AgendaEventTypeFlags {
	const hasMultipleParticipants = (resource.participantCount ?? 0) > 1;
	const maxParticipants = resource.maxParticipants;
	const capacity = maxParticipants != null ? classCapacityLabel(maxParticipants) : null;
	const isGroupClass = capacity === 'Groep' || resource.isGroupLesson;
	const isLessonEvent = Boolean(resource.isLesson) || resource.sourceType === 'scheduled_class';
	const isProjectEvent = resource.sourceType === 'project';
	const isTrialEvent = resource.sourceType === 'trial_lesson';

	return {
		isGroupClass,
		isLessonEvent,
		isProjectEvent,
		isTrialEvent,
		isDuoLesson: capacity === 'Duo' || Boolean(resource.isDuoLesson),
		hasMultipleParticipants,
	};
}

export function resolveAgendaEventIconType(flags: AgendaEventTypeFlags): AgendaEventIconType {
	if (flags.isTrialEvent) return 'trial';
	if (flags.isProjectEvent) return 'project';
	if (flags.isGroupClass) return 'group';
	if (flags.isLessonEvent && !flags.isProjectEvent && !flags.isGroupClass && flags.isDuoLesson) {
		return 'duo';
	}
	if (flags.isLessonEvent && !flags.isProjectEvent && !flags.isGroupClass && !flags.isDuoLesson) {
		return 'lesson';
	}
	if (!flags.isLessonEvent && !flags.isProjectEvent && !flags.isGroupClass && flags.hasMultipleParticipants) {
		return 'multi_participant';
	}
	return null;
}

export function getCancellationBanTitle(isTeacherCancelled: boolean): string {
	return isTeacherCancelled ? 'Docent heeft afgezegd (inhalen vereist)' : 'Leerling heeft afgezegd';
}
