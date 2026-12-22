import type { DeviationInfo } from '@/components/agenda/AgendaEventFormDialog';
import {
	buildOccurrenceParticipantProfiles,
	type OccurrenceParticipantProfile,
	resolveOccurrenceParticipantIds,
	resolveOriginalSeparateLessonCount,
} from '@/components/agenda/agendaOccurrenceParticipantHelpers';
import type { CalendarEvent } from '@/components/agenda/types';
import type { useAgendaUI } from '@/hooks/useAgendaUI';
import { findAgreementsForClass } from '@/lib/agenda/agendaEventLookup';
import type { ScheduledClassInfo } from '@/lib/agenda/enrichAgendaEventContext';
import { formatTimeFromDate } from '@/lib/time/time-format';
import type { AgendaEventDeviationRow } from '@/types/agenda-events';
import type { AgendaLessonAgreement } from '@/types/lesson-agreements';

type DeviationsByEventId = Map<string, Map<string, AgendaEventDeviationRow>>;

type AgendaUI = ReturnType<typeof useAgendaUI>;

interface DerivedStateInput {
	ui: AgendaUI;
	deviationsByEventId: DeviationsByEventId;
	agreementsMap: Map<string, AgendaLessonAgreement>;
	scheduledClassesMap: Map<string, ScheduledClassInfo>;
	effectiveUserId: string | undefined;
	isPrivileged: boolean;
}

export interface AgendaViewDerivedState {
	occurrenceParticipantIds: string[] | null;
	occurrenceParticipantProfiles: Record<string, OccurrenceParticipantProfile> | null;
	occurrenceOverrides: { title: string | null; description: string | null; color: string | null } | null;
	occurrenceTimes: { start: string | null; end: string | null };
	editingAgreement: AgendaLessonAgreement | undefined;
	readonlyParticipantIds: string[];
	canAddParticipants: boolean;
	deviationInfo: DeviationInfo | null;
	lessonType: { name: string; icon: string | undefined; color: string | undefined } | null;
}

function getSelectedOccurrenceDeviation(ui: AgendaUI, deviationsByEventId: DerivedStateInput['deviationsByEventId']) {
	if (!ui.selectedEvent?.resource.eventId || !ui.selectedEvent.resource.originalDate || !ui.editingEvent?.id) {
		return null;
	}
	return (
		deviationsByEventId.get(ui.selectedEvent.resource.eventId)?.get(ui.selectedEvent.resource.originalDate) ?? null
	);
}

function getEditingAgreement(
	ui: AgendaUI,
	agreementsMap: DerivedStateInput['agreementsMap'],
): AgendaLessonAgreement | undefined {
	if (ui.editingEvent?.source_type !== 'scheduled_class' || !ui.editingEvent.source_id) return undefined;
	return findAgreementsForClass(agreementsMap.values(), ui.editingEvent.source_id)[0];
}

function idsWithTeacher(ids: string[], teacherUserId: string | undefined): string[] {
	if (!teacherUserId) return ids;
	if (ids.includes(teacherUserId)) return ids;
	return [...ids, teacherUserId];
}

function firstDefinedTeacherId(
	scheduledClass: ScheduledClassInfo | undefined,
	selectedEvent: CalendarEvent | null,
	editingAgreement: AgendaLessonAgreement | undefined,
): string | undefined {
	if (scheduledClass?.teacherUserId) return scheduledClass.teacherUserId;
	if (selectedEvent?.resource.teacherUserId) return selectedEvent.resource.teacherUserId;
	return editingAgreement?.teacherUserId;
}

function agreementParticipantIds(editingAgreement: AgendaLessonAgreement | undefined): string[] {
	if (!editingAgreement) return [];
	return idsWithTeacher([editingAgreement.student_user_id], editingAgreement.teacherUserId);
}

function buildReadonlyParticipantIds(
	editingAgreement: AgendaLessonAgreement | undefined,
	selectedEvent: CalendarEvent | null,
	scheduledClass: ScheduledClassInfo | undefined,
): string[] {
	const mergedParticipants = selectedEvent?.resource.participants;
	if (mergedParticipants?.length) {
		return idsWithTeacher(
			[...mergedParticipants],
			firstDefinedTeacherId(undefined, selectedEvent, editingAgreement),
		);
	}
	const memberIds = scheduledClass?.memberUserIds;
	if (memberIds && memberIds.length > 0) {
		return idsWithTeacher([...memberIds], firstDefinedTeacherId(scheduledClass, selectedEvent, editingAgreement));
	}
	return agreementParticipantIds(editingAgreement);
}

function buildCanAddParticipants(
	isPrivileged: boolean,
	ui: AgendaUI,
	editingAgreement: AgendaLessonAgreement | undefined,
	scheduledClass: ScheduledClassInfo | undefined,
	effectiveUserId: string | undefined,
): boolean {
	if (!isPrivileged) return false;
	if (ui.editingEvent?.source_type !== 'scheduled_class' || !ui.editingEvent.source_id) {
		return true;
	}
	const teacherUserId = scheduledClass?.teacherUserId ?? editingAgreement?.teacherUserId;
	if (!teacherUserId) return true;
	return effectiveUserId === teacherUserId;
}

function buildDeviationInfo(ui: AgendaUI): DeviationInfo | null {
	const resource = ui.selectedEvent?.resource;
	if (!resource?.deviationId || !resource.originalDate || !resource.originalStartTime) return null;
	if (!(resource.isDeviation || resource.isCancelled)) return null;
	return {
		deviationId: resource.deviationId,
		originalDate: resource.originalDate,
		originalStartTime: resource.originalStartTime,
		isCancelled: resource.isCancelled,
		hasTimeOrDateChange: resource.hasTimeOrDateChange ?? false,
		originalSeparateLessonCount: resolveOriginalSeparateLessonCount(resource),
	};
}

function buildLessonType(selectedEvent: CalendarEvent | null) {
	if (!selectedEvent?.resource.lessonTypeName) return null;
	return {
		name: selectedEvent.resource.lessonTypeName,
		icon: selectedEvent.resource.lessonTypeIcon ?? undefined,
		color: selectedEvent.resource.lessonTypeColor ?? undefined,
	};
}

export function buildAgendaViewDerivedState(input: DerivedStateInput): AgendaViewDerivedState {
	const { ui, deviationsByEventId, agreementsMap, scheduledClassesMap, effectiveUserId, isPrivileged } = input;
	const selectedOccurrenceDeviation = getSelectedOccurrenceDeviation(ui, deviationsByEventId);
	const editingAgreement = getEditingAgreement(ui, agreementsMap);
	const classId = ui.editingEvent?.source_type === 'scheduled_class' ? ui.editingEvent.source_id : null;
	const scheduledClass = classId ? scheduledClassesMap.get(classId) : undefined;

	const occurrenceParticipantIds = resolveOccurrenceParticipantIds(
		selectedOccurrenceDeviation?.participant_ids,
		ui.selectedEvent,
		editingAgreement,
	);

	const occurrenceOverrides = selectedOccurrenceDeviation
		? {
				title: selectedOccurrenceDeviation.title ?? null,
				description: selectedOccurrenceDeviation.description ?? null,
				color: selectedOccurrenceDeviation.color ?? null,
			}
		: null;

	const occurrenceTimes = !ui.selectedEvent?.resource.isDeviation
		? { start: null, end: null }
		: {
				start: ui.selectedEvent.start ? formatTimeFromDate(ui.selectedEvent.start) : null,
				end: ui.selectedEvent.end ? formatTimeFromDate(ui.selectedEvent.end) : null,
			};

	return {
		occurrenceParticipantIds,
		occurrenceParticipantProfiles: buildOccurrenceParticipantProfiles(
			ui.selectedEvent,
			editingAgreement,
			occurrenceParticipantIds,
		),
		occurrenceOverrides,
		occurrenceTimes,
		editingAgreement,
		readonlyParticipantIds: buildReadonlyParticipantIds(editingAgreement, ui.selectedEvent, scheduledClass),
		canAddParticipants: buildCanAddParticipants(
			isPrivileged,
			ui,
			editingAgreement,
			scheduledClass,
			effectiveUserId,
		),
		deviationInfo: buildDeviationInfo(ui),
		lessonType: buildLessonType(ui.selectedEvent),
	};
}
