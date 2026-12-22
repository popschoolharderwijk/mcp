import type { User } from '@supabase/supabase-js';
import { useEffect, useMemo, useRef } from 'react';
import type { View } from 'react-big-calendar';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import { buildAgendaViewDerivedState } from '@/components/agenda/agendaViewDerivedState';
import { useAgendaViewHandlers } from '@/components/agenda/useAgendaViewHandlers';
import { useAgendaData } from '@/hooks/useAgendaData';
import { useAgendaUI } from '@/hooks/useAgendaUI';
import {
	agendaRowsIncludeTrialLessons,
	collectAgendaLessonTypeFilterOptions,
	filterAgendaEventsByLessonTypeSelection,
	resolveAgendaLessonTypeFilterSelection,
} from '@/lib/agenda/agendaLessonTypeFilterHelpers';
import { buildCalendarEvents } from '@/lib/agenda/buildCalendarEvents';
import { getCalendarProps } from '@/lib/agenda/calendarProps';
import { resolveAgendaTimeGrid } from '@/lib/agenda/resolveAgendaScrollToTime';
import { parseDbDateValue } from '@/lib/date/datePickerHelpers';
import type { AgendaEventRow } from '@/types/agenda-events';

interface UseAgendaViewModelParams {
	effectiveUserId: string | undefined;
	canEdit: boolean;
	canManageAgenda: boolean;
	isPrivileged: boolean;
	user: User | null;
	initialDate?: Date;
	initialView?: View;
	initialEventId?: string | null;
	initialTrialId?: string | null;
	initialScrollToTime?: Date | null;
	onAgendaChanged?: () => void;
}

type FocusableAgendaEvent = Pick<AgendaEventRow, 'id' | 'source_type' | 'source_id' | 'start_date' | 'start_time'>;

function isValidFocusDate(value: Date | null | undefined): value is Date {
	return value instanceof Date && !Number.isNaN(value.getTime());
}

function shouldFocusInitialAgendaEvent(
	initialEventId: string | null | undefined,
	initialTrialId: string | null | undefined,
	alreadyFocused: boolean,
	loading: boolean,
): boolean {
	if (alreadyFocused || loading) return false;
	return Boolean(initialEventId || initialTrialId);
}

/** Resolve highlight target from an explicit event id or trial_lessons.id. */
export function resolveFocusedAgendaEventId(
	agendaEvents: ReadonlyArray<FocusableAgendaEvent>,
	initialEventId?: string | null,
	initialTrialId?: string | null,
): string | null {
	if (initialEventId) return initialEventId;
	if (!initialTrialId) return null;
	return (
		agendaEvents.find((event) => event.source_type === 'trial_lesson' && event.source_id === initialTrialId)?.id ??
		null
	);
}

type AgendaInitialFocus = {
	eventId: string | null;
	/** Present only when the caller did not supply a focus date. */
	currentDate?: Date;
	/** Present only when the caller did not supply a scroll time. */
	scrollToTime?: Date | null;
};

/**
 * Deep-link focus for AgendaView. Prefer caller-supplied date/scroll (e.g. moved trial
 * scheduled_* values) so agenda_events.start_* does not snap the view back after load.
 */
export function resolveAgendaInitialFocus(input: {
	initialDate?: Date;
	initialScrollToTime?: Date | null;
	initialEventId?: string | null;
	initialTrialId?: string | null;
	agendaEvents: ReadonlyArray<FocusableAgendaEvent>;
}): AgendaInitialFocus {
	const eventId = resolveFocusedAgendaEventId(input.agendaEvents, input.initialEventId, input.initialTrialId);
	const keepInitialDate = isValidFocusDate(input.initialDate);
	const keepInitialScroll = isValidFocusDate(input.initialScrollToTime);

	if (keepInitialDate && keepInitialScroll) {
		return { eventId };
	}

	const event = eventId ? input.agendaEvents.find((row) => row.id === eventId) : undefined;
	const fallbackDate = event ? parseDbDateValue(event.start_date) : undefined;
	const fallbackScroll = event ? new Date(`${event.start_date}T${event.start_time}`) : undefined;
	const validFallbackScroll = isValidFocusDate(fallbackScroll) ? fallbackScroll : null;

	return {
		eventId,
		...(keepInitialDate ? {} : { currentDate: fallbackDate }),
		...(keepInitialScroll ? {} : { scrollToTime: validFallbackScroll }),
	};
}

function applyAgendaInitialFocus(
	focus: AgendaInitialFocus,
	setCurrentDate: (date: Date) => void,
	setHighlightScrollToTime: (date: Date | null) => void,
	setHighlightedEventId: (id: string | null) => void,
): boolean {
	if (!focus.eventId) return false;
	if (focus.currentDate) setCurrentDate(focus.currentDate);
	if (focus.scrollToTime !== undefined) setHighlightScrollToTime(focus.scrollToTime);
	setHighlightedEventId(focus.eventId);
	return true;
}

export function useAgendaViewModel(params: UseAgendaViewModelParams) {
	const {
		effectiveUserId,
		canEdit,
		canManageAgenda,
		isPrivileged,
		user,
		initialDate,
		initialView,
		initialEventId,
		initialTrialId,
		initialScrollToTime,
		onAgendaChanged,
	} = params;
	const { settings } = useAppSettingsContext();
	const agendaData = useAgendaData(effectiveUserId);
	const ui = useAgendaUI({ initialDate, initialView, initialScrollToTime });
	const focusedInitialEventRef = useRef(false);
	const {
		setCurrentDate,
		setHighlightedEventId,
		highlightedEventId,
		setHighlightScrollToTime,
		highlightScrollToTime,
		openingForEditRef,
		formDialogOpen,
	} = ui;

	useEffect(() => {
		if (!formDialogOpen) openingForEditRef.current = false;
	}, [formDialogOpen, openingForEditRef]);

	useEffect(() => {
		if (
			!shouldFocusInitialAgendaEvent(
				initialEventId,
				initialTrialId,
				focusedInitialEventRef.current,
				agendaData.loading,
			)
		) {
			return;
		}
		focusedInitialEventRef.current = true;
		const applied = applyAgendaInitialFocus(
			resolveAgendaInitialFocus({
				initialDate,
				initialScrollToTime,
				initialEventId,
				initialTrialId,
				agendaEvents: agendaData.agendaEvents,
			}),
			setCurrentDate,
			setHighlightScrollToTime,
			setHighlightedEventId,
		);
		if (!applied) return;

		// Matches `.agenda-event-focus-highlight` in index.css (0.7s × 3 iterations).
		const clearHighlightTimer = setTimeout(() => setHighlightedEventId(null), 2100);
		return () => clearTimeout(clearHighlightTimer);
	}, [
		initialDate,
		initialScrollToTime,
		initialEventId,
		initialTrialId,
		agendaData.loading,
		agendaData.agendaEvents,
		setCurrentDate,
		setHighlightedEventId,
		setHighlightScrollToTime,
	]);

	const lessonTypeFilterOptions = useMemo(
		() =>
			collectAgendaLessonTypeFilterOptions(
				agendaData.agreementsMap.values(),
				agendaData.scheduledClassesMap.values(),
			),
		[agendaData.agreementsMap, agendaData.scheduledClassesMap],
	);

	const hasTrials = useMemo(() => agendaRowsIncludeTrialLessons(agendaData.agendaEvents), [agendaData.agendaEvents]);

	const events = useMemo(
		() =>
			filterAgendaEventsByLessonTypeSelection(
				buildCalendarEvents(agendaData.getEnrichedEvents(ui.currentDate, effectiveUserId), ui.optimisticMove),
				resolveAgendaLessonTypeFilterSelection(
					ui.lessonTypeFilterSelection,
					lessonTypeFilterOptions,
					hasTrials,
				),
			),
		[
			agendaData.getEnrichedEvents,
			ui.currentDate,
			effectiveUserId,
			ui.optimisticMove,
			ui.lessonTypeFilterSelection,
			lessonTypeFilterOptions,
			hasTrials,
		],
	);

	const timeGrid = useMemo(
		() => resolveAgendaTimeGrid(events, new Date(), settings.agenda, highlightScrollToTime),
		[events, settings.agenda, highlightScrollToTime],
	);

	const derived = useMemo(
		() =>
			buildAgendaViewDerivedState({
				ui,
				deviationsByEventId: agendaData.deviationsByEventId,
				agreementsMap: agendaData.agreementsMap,
				scheduledClassesMap: agendaData.scheduledClassesMap,
				effectiveUserId,
				isPrivileged,
			}),
		[
			ui,
			agendaData.deviationsByEventId,
			agendaData.agreementsMap,
			agendaData.scheduledClassesMap,
			effectiveUserId,
			isPrivileged,
		],
	);

	const handlers = useAgendaViewHandlers({
		ui,
		canEdit,
		user,
		agendaEvents: agendaData.agendaEvents,
		deviations: agendaData.deviations,
		agreementsMap: agendaData.agreementsMap,
		loadData: agendaData.loadData,
		onAgendaChanged,
	});

	const calendarProps = getCalendarProps({
		events,
		currentView: ui.currentView,
		currentDate: ui.currentDate,
		canEdit,
		isOwnAgenda: canManageAgenda,
		min: timeGrid.min,
		max: timeGrid.max,
		scrollToTime: timeGrid.scrollToTime,
		step: settings.agenda.slot_minutes,
		onEventDrop: handlers.handleEventDrop,
		onSelectEvent: handlers.handleSelectEvent,
		onSelectSlot: handlers.handleSelectSlot,
		setCurrentView: ui.setCurrentView,
		setCurrentDate: ui.setCurrentDate,
		noLessonPeriods: agendaData.noLessonPeriods,
		highlightedEventId,
	});

	return {
		ui,
		derived,
		handlers,
		calendarProps,
		loading: agendaData.loading,
		lessonTypeFilter: {
			options: lessonTypeFilterOptions,
			selection: ui.lessonTypeFilterSelection,
			onSelect: ui.setLessonTypeFilterSelection,
			hasTrials,
		},
	};
}
