import type { CalendarEvent } from '@/components/agenda/types';
import type { ScheduledClassInfo } from '@/lib/agenda/enrichAgendaEventContext';
import type { AgendaEventRow } from '@/types/agenda-events';
import type { AgendaLessonAgreement } from '@/types/lesson-agreements';

interface AgendaOfferingFilterOption {
	id: string;
	name: string;
}

export interface AgendaLessonTypeFilterOption {
	id: string;
	name: string;
	icon: string | null;
	color: string | null;
	offerings: AgendaOfferingFilterOption[];
}

/** Single selection for the agenda lesson-type filter. */
export type AgendaLessonTypeFilterSelection =
	| { kind: 'all' }
	| { kind: 'non-lessons' }
	| { kind: 'trials' }
	| { kind: 'lesson-type'; lessonTypeId: string }
	| { kind: 'offering'; lessonFormId: string };

export const AGENDA_LESSON_TYPE_FILTER_ALL: AgendaLessonTypeFilterSelection = { kind: 'all' };

export const AGENDA_LESSON_TYPE_FILTER_VALUE_ALL = 'all';
export const AGENDA_LESSON_TYPE_FILTER_VALUE_NON_LESSONS = 'non-lessons';
export const AGENDA_LESSON_TYPE_FILTER_VALUE_TRIALS = 'trials';
const AGENDA_LESSON_TYPE_FILTER_VALUE_OFFERING_PREFIX = 'offering:';

function compareLessonTypeOptionName(a: AgendaLessonTypeFilterOption, b: AgendaLessonTypeFilterOption): number {
	return a.name.localeCompare(b.name, 'nl');
}

function compareOfferingName(a: AgendaOfferingFilterOption, b: AgendaOfferingFilterOption): number {
	return a.name.localeCompare(b.name, 'nl');
}

function addOfferingToOption(
	option: AgendaLessonTypeFilterOption,
	lessonFormId: string | null | undefined,
	lessonFormName: string | null | undefined,
): void {
	if (!lessonFormId || !lessonFormName) return;
	if (option.offerings.some((offering) => offering.id === lessonFormId)) return;
	option.offerings.push({ id: lessonFormId, name: lessonFormName });
	option.offerings.sort(compareOfferingName);
}

function ensureLessonTypeOption(
	byId: Map<string, AgendaLessonTypeFilterOption>,
	id: string,
	name: string,
	icon: string | null,
	color: string | null,
): AgendaLessonTypeFilterOption {
	const existing = byId.get(id);
	if (existing) return existing;
	const created: AgendaLessonTypeFilterOption = { id, name, icon, color, offerings: [] };
	byId.set(id, created);
	return created;
}

/** Unique lesson types and lesson forms from loaded agenda agreements and scheduled classes. */
export function collectAgendaLessonTypeFilterOptions(
	agreements: Iterable<AgendaLessonAgreement>,
	scheduledClasses: Iterable<ScheduledClassInfo>,
): AgendaLessonTypeFilterOption[] {
	const byId = new Map<string, AgendaLessonTypeFilterOption>();

	for (const agreement of agreements) {
		const id = agreement.lesson_type_id;
		if (!id) continue;
		ensureLessonTypeOption(
			byId,
			id,
			agreement.lesson_types.name,
			agreement.lesson_types.icon,
			agreement.lesson_types.color,
		);
	}

	for (const cls of scheduledClasses) {
		const id = cls.lessonTypeId;
		if (!id) continue;
		const option = ensureLessonTypeOption(
			byId,
			id,
			cls.lessonTypeName ?? cls.name,
			cls.lessonTypeIcon,
			cls.lessonTypeColor,
		);
		addOfferingToOption(option, cls.lessonFormId, cls.lessonFormName);
	}

	return [...byId.values()].sort(compareLessonTypeOptionName);
}

export function agendaRowsIncludeTrialLessons(events: Iterable<AgendaEventRow>): boolean {
	for (const event of events) {
		if (event.source_type === 'trial_lesson') return true;
	}
	return false;
}

/** Stable string value for a filter selection (trigger/list item keys). */
export function agendaLessonTypeFilterSelectionToValue(selection: AgendaLessonTypeFilterSelection): string {
	if (selection.kind === 'all') return AGENDA_LESSON_TYPE_FILTER_VALUE_ALL;
	if (selection.kind === 'non-lessons') return AGENDA_LESSON_TYPE_FILTER_VALUE_NON_LESSONS;
	if (selection.kind === 'trials') return AGENDA_LESSON_TYPE_FILTER_VALUE_TRIALS;
	if (selection.kind === 'offering')
		return `${AGENDA_LESSON_TYPE_FILTER_VALUE_OFFERING_PREFIX}${selection.lessonFormId}`;
	return selection.lessonTypeId;
}

function offeringStillAvailable(options: readonly AgendaLessonTypeFilterOption[], lessonFormId: string): boolean {
	return options.some((option) => option.offerings.some((offering) => offering.id === lessonFormId));
}

/** Effective selection for UI and filtering; missing lesson-type ids / trials fall back to all. */
export function resolveAgendaLessonTypeFilterSelection(
	selection: AgendaLessonTypeFilterSelection,
	options: readonly AgendaLessonTypeFilterOption[],
	hasTrials = false,
): AgendaLessonTypeFilterSelection {
	if (selection.kind === 'trials') {
		return hasTrials ? selection : AGENDA_LESSON_TYPE_FILTER_ALL;
	}
	if (selection.kind === 'offering') {
		return offeringStillAvailable(options, selection.lessonFormId) ? selection : AGENDA_LESSON_TYPE_FILTER_ALL;
	}
	if (selection.kind !== 'lesson-type') return selection;
	const stillAvailable = options.some((option) => option.id === selection.lessonTypeId);
	if (stillAvailable) return selection;
	return AGENDA_LESSON_TYPE_FILTER_ALL;
}

/** Apply the current filter selection to calendar events. */
export function filterAgendaEventsByLessonTypeSelection(
	events: CalendarEvent[],
	selection: AgendaLessonTypeFilterSelection,
): CalendarEvent[] {
	if (selection.kind === 'all') return events;
	if (selection.kind === 'non-lessons') {
		return events.filter((event) => !event.resource.isLesson);
	}
	if (selection.kind === 'trials') {
		return events.filter((event) => event.resource.sourceType === 'trial_lesson');
	}
	if (selection.kind === 'offering') {
		const lessonFormId = selection.lessonFormId;
		return events.filter((event) => event.resource.lessonFormId === lessonFormId);
	}
	const lessonTypeId = selection.lessonTypeId;
	return events.filter((event) => event.resource.lessonTypeId === lessonTypeId);
}

export function shouldShowAgendaLessonTypeFilter(
	options: readonly AgendaLessonTypeFilterOption[],
	hasTrials: boolean,
): boolean {
	return options.length > 0 || hasTrials;
}
