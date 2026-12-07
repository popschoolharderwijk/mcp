import { type ComponentProps, type ReactNode, type Ref, useCallback, useEffect, useRef, useState } from 'react';
import type { View } from 'react-big-calendar';
import { Calendar } from 'react-big-calendar';
import dragAndDropAddon from 'react-big-calendar/lib/addons/dragAndDrop';
import { AgendaFullscreenProvider } from '@/components/agenda/AgendaFullscreenContext';
import {
	type AgendaLessonTypeFilterContextValue,
	AgendaLessonTypeFilterProvider,
} from '@/components/agenda/AgendaLessonTypeFilterContext';
import { AgendaReloadProvider } from '@/components/agenda/AgendaReloadContext';
import { CalendarViewProvider } from '@/components/agenda/CalendarViewContext';
import { Legend } from '@/components/agenda/Legend';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { resolveAgendaNavigateFromKeyboard, shouldToggleAgendaFullscreen } from '@/lib/agenda/agendaFullscreenKeyboard';
import type { getCalendarProps } from '@/lib/agenda/calendarProps';
import { resolveAgendaStepDate } from '@/lib/agenda/calendarToolbarNavigationHelpers';
import { cn } from '@/lib/utils';

// CJS addon: Vite unwraps `exports.default`; some hosts (e.g. Lovable/Rolldown) leave `{ default: fn }`.
const withDragAndDrop =
	typeof dragAndDropAddon === 'function'
		? dragAndDropAddon
		: (dragAndDropAddon as unknown as { default: typeof dragAndDropAddon }).default;

const DragAndDropCalendar = withDragAndDrop(Calendar);

const AGENDA_EVENT_LAYOUT_STYLE = `
	.popschool-calendar .rbc-time-view .rbc-event {
		container-type: size;
		container-name: agenda-event;
	}
	/* Half-hour (and other short) slots: single-line ellipsis. Taller slots use -webkit-line-clamp below. */
	.popschool-calendar .rbc-time-view .agenda-event-title {
		min-inline-size: 0;
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	@container agenda-event (max-height: 1.5rem) {
		.popschool-calendar .rbc-time-view .rbc-event-label {
			display: none;
		}
	}
	@container agenda-event (min-height: 2.25rem) {
		.popschool-calendar .rbc-time-view .agenda-event-title {
			white-space: normal;
			overflow-wrap: break-word;
			display: -webkit-box;
			-webkit-box-orient: vertical;
			-webkit-line-clamp: 2;
		}
	}
	@container agenda-event (min-height: 3rem) {
		.popschool-calendar .rbc-time-view .agenda-event-title {
			-webkit-line-clamp: 3;
		}
	}
	@container agenda-event (min-height: 3.75rem) {
		.popschool-calendar .rbc-time-view .agenda-event-title {
			-webkit-line-clamp: 4;
		}
	}
`;

interface AgendaCalendarPanelProps {
	calendarProps: ReturnType<typeof getCalendarProps>;
	currentView: View;
	currentDate: Date;
	isFullscreen: boolean;
	onFullscreenChange: (fullscreen: boolean) => void;
	lessonTypeFilter: AgendaLessonTypeFilterContextValue;
	canEdit: boolean;
	onReload: () => void | Promise<void>;
	highlightedEventId?: string | null;
}

/** RBC only applies scrollToTime on mount; pin the highlighted event in `.rbc-time-content` after paint. */
function scrollTimeContentToHighlightedEvent(root: HTMLElement | null): boolean {
	if (!root) return false;
	const content = root.querySelector('.rbc-time-content');
	const eventEl = root.querySelector('.rbc-event.agenda-event-focus-highlight');
	if (!(content instanceof HTMLElement) || !(eventEl instanceof HTMLElement)) return false;
	const nextTop =
		content.scrollTop + (eventEl.getBoundingClientRect().top - content.getBoundingClientRect().top) - 12;
	content.scrollTop = Math.max(0, nextTop);
	return true;
}

function agendaCalendarShellClass(canEdit: boolean, isFullscreen: boolean) {
	return cn(
		'popschool-calendar overflow-hidden flex-1 flex flex-col min-h-0',
		canEdit ? 'popschool-calendar-editable' : null,
		isFullscreen ? 'rounded-none border-0 bg-background' : 'rounded-lg border border-border bg-card',
	);
}

function useAgendaCalendarKeyboard(params: {
	onNavigateDate: (date: Date) => void;
	currentDate: Date;
	currentView: View;
	isFullscreen: boolean;
	onFullscreenChange: (fullscreen: boolean) => void;
}) {
	const { onNavigateDate, currentDate, currentView, isFullscreen, onFullscreenChange } = params;

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (shouldToggleAgendaFullscreen(event)) {
				event.preventDefault();
				onFullscreenChange(!isFullscreen);
				return;
			}
			const action = resolveAgendaNavigateFromKeyboard(event);
			if (!action) return;
			event.preventDefault();
			onNavigateDate(action === 'TODAY' ? new Date() : resolveAgendaStepDate(currentDate, currentView, action));
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [onNavigateDate, currentDate, currentView, isFullscreen, onFullscreenChange]);
}

function AgendaCalendarPanelBody({
	calendar,
	currentView,
	canEdit,
	isFullscreen,
	shellRef,
}: {
	calendar: ReactNode;
	currentView: View;
	canEdit: boolean;
	isFullscreen: boolean;
	shellRef?: Ref<HTMLDivElement>;
}) {
	return (
		<>
			{/* No ScrollArea: Radix viewport uses display:table and collapses RBC agenda-view height. */}
			<div ref={shellRef} className={agendaCalendarShellClass(canEdit, isFullscreen)}>
				{calendar}
			</div>
			<Legend show={currentView !== 'agenda'} />
		</>
	);
}

export function AgendaCalendarPanel({
	calendarProps,
	currentView,
	currentDate,
	isFullscreen,
	onFullscreenChange,
	lessonTypeFilter,
	canEdit,
	onReload,
	highlightedEventId,
}: AgendaCalendarPanelProps) {
	const dndProps = calendarProps as unknown as ComponentProps<typeof DragAndDropCalendar>;
	const shellRef = useRef<HTMLDivElement>(null);
	const [reloading, setReloading] = useState(false);
	const reload = useCallback(() => {
		if (reloading) return;
		setReloading(true);
		void Promise.resolve(onReload()).finally(() => setReloading(false));
	}, [onReload, reloading]);

	useAgendaCalendarKeyboard({
		onNavigateDate: calendarProps.onNavigate,
		currentDate,
		currentView,
		isFullscreen,
		onFullscreenChange,
	});

	// Remount when view or time-grid scroll window changes (RBC applies scrollToTime on mount only).
	// Do not key on currentDate — full remount each week makes the day header jump one frame.
	const calendarMountKey = `${currentView}-${calendarProps.min.getTime()}-${calendarProps.scrollToTime.getTime()}`;

	useEffect(() => {
		// Re-run after RBC remounts for a new scrollToTime/min (calendarMountKey).
		if (!highlightedEventId || !calendarMountKey) return;
		let cancelled = false;
		let frames = 0;
		const tick = () => {
			if (cancelled) return;
			if (scrollTimeContentToHighlightedEvent(shellRef.current) || frames >= 16) return;
			frames += 1;
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
		return () => {
			cancelled = true;
		};
	}, [highlightedEventId, calendarMountKey]);

	const calendar = (
		<CalendarViewProvider value={currentView}>
			<DragAndDropCalendar key={calendarMountKey} {...dndProps} />
		</CalendarViewProvider>
	);
	const panelBody = (
		<AgendaCalendarPanelBody
			calendar={calendar}
			currentView={currentView}
			canEdit={canEdit}
			isFullscreen={isFullscreen}
			shellRef={shellRef}
		/>
	);

	return (
		<AgendaFullscreenProvider
			value={{
				isFullscreen,
				toggleFullscreen: () => onFullscreenChange(!isFullscreen),
			}}
		>
			<AgendaReloadProvider value={{ reloading, reload }}>
				<AgendaLessonTypeFilterProvider value={lessonTypeFilter}>
					<div className="flex flex-col gap-4 flex-1 min-h-0">
						<style>{AGENDA_EVENT_LAYOUT_STYLE}</style>
						{isFullscreen ? null : panelBody}
						<Dialog open={isFullscreen} onOpenChange={onFullscreenChange}>
							<DialogContent
								hideCloseButton
								className="flex h-[100dvh] max-h-[100dvh] w-screen max-w-none flex-col gap-4 rounded-none border-0 p-4 sm:rounded-none"
							>
								<DialogTitle className="sr-only">Agenda volledig scherm</DialogTitle>
								{isFullscreen ? panelBody : null}
							</DialogContent>
						</Dialog>
					</div>
				</AgendaLessonTypeFilterProvider>
			</AgendaReloadProvider>
		</AgendaFullscreenProvider>
	);
}
