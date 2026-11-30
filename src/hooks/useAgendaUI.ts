import { useRef, useState } from 'react';
import type { View } from 'react-big-calendar';
import type { RecurrenceScope } from '@/components/agenda/RecurrenceChoiceDialog';
import type { CalendarEvent } from '@/components/agenda/types';
import {
	AGENDA_LESSON_TYPE_FILTER_ALL,
	type AgendaLessonTypeFilterSelection,
} from '@/lib/agenda/agendaLessonTypeFilterHelpers';
import type { OptimisticMove } from '@/lib/agenda/buildCalendarEvents';
import { now } from '@/lib/date/date-format';
import type { AgendaEventRow } from '@/types/agenda-events';

function useAgendaCalendarUiState() {
	const [currentView, setCurrentView] = useState<View>('week');
	const [currentDate, setCurrentDate] = useState(() => now());
	const [isFullscreen, setIsFullscreen] = useState(false);

	return {
		currentView,
		setCurrentView,
		currentDate,
		setCurrentDate,
		isFullscreen,
		setIsFullscreen,
	};
}

function useAgendaFormDialogUiState() {
	const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
	const [formDialogOpen, setFormDialogOpen] = useState(false);
	const [editingEvent, setEditingEvent] = useState<AgendaEventRow | null>(null);
	const [newEventSlot, setNewEventSlot] = useState<{ start: Date; end: Date } | null>(null);
	const openingForEditRef = useRef(false);

	return {
		selectedEvent,
		setSelectedEvent,
		formDialogOpen,
		setFormDialogOpen,
		editingEvent,
		setEditingEvent,
		newEventSlot,
		setNewEventSlot,
		openingForEditRef,
	};
}

function useAgendaCancelRecurrenceUiState() {
	const [isCancelling, setIsCancelling] = useState(false);
	const [cancelLessonConfirmOpen, setCancelLessonConfirmOpen] = useState(false);
	const [recurrenceChoiceOpen, setRecurrenceChoiceOpen] = useState(false);
	const [recurrenceChoiceAction, setRecurrenceChoiceAction] = useState<'change' | 'cancel'>('change');
	const [pendingCancelScope, setPendingCancelScope] = useState<RecurrenceScope>('single');

	return {
		isCancelling,
		setIsCancelling,
		cancelLessonConfirmOpen,
		setCancelLessonConfirmOpen,
		recurrenceChoiceOpen,
		setRecurrenceChoiceOpen,
		recurrenceChoiceAction,
		setRecurrenceChoiceAction,
		pendingCancelScope,
		setPendingCancelScope,
	};
}

function useAgendaMoveModalUiState() {
	const [pendingDrop, setPendingDrop] = useState<{ event: CalendarEvent; start: Date; end: Date } | null>(null);
	const [optimisticMove, setOptimisticMove] = useState<OptimisticMove | null>(null);

	return {
		pendingDrop,
		setPendingDrop,
		optimisticMove,
		setOptimisticMove,
	};
}

function useAgendaLessonTypeFilterUiState() {
	const [lessonTypeFilterSelection, setLessonTypeFilterSelection] =
		useState<AgendaLessonTypeFilterSelection>(AGENDA_LESSON_TYPE_FILTER_ALL);

	return {
		lessonTypeFilterSelection,
		setLessonTypeFilterSelection,
	};
}

export function useAgendaUI() {
	return {
		...useAgendaCalendarUiState(),
		...useAgendaFormDialogUiState(),
		...useAgendaCancelRecurrenceUiState(),
		...useAgendaMoveModalUiState(),
		...useAgendaLessonTypeFilterUiState(),
	};
}
