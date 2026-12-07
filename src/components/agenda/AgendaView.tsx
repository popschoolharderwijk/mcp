import type { View } from 'react-big-calendar';
import { AgendaCalendarPanel } from '@/components/agenda/AgendaCalendarPanel';
import { AgendaViewDialogs } from '@/components/agenda/AgendaViewDialogs';
import { useAgendaViewController } from '@/components/agenda/useAgendaViewController';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';

export interface AgendaViewProps {
	userId?: string;
	canEdit?: boolean;
	/** Parent must supply a bounded height (`h-full` fill chain). */
	layout?: 'page' | 'embedded';
	/** Open the calendar on this date (e.g. when deep-linking a trial appointment). */
	initialDate?: Date;
	/** Calendar view on first mount (defaults to week). */
	initialView?: View;
	/** After load, highlight this agenda_events.id once. */
	initialEventId?: string | null;
	/** Fallback when initialEventId is missing: resolve agenda_events via trial_lessons.id. */
	initialTrialId?: string | null;
	/** Preferred time-grid scroll target before the focused row is resolved. */
	initialScrollToTime?: Date | null;
	/** Fired after a successful agenda mutation reload (drop, save, cancel, …). */
	onAgendaChanged?: () => void;
}

export function AgendaView(props: AgendaViewProps = {}) {
	const {
		ui,
		derived,
		handlers,
		calendarProps,
		loading,
		agendaUserId,
		canEdit,
		canManageAgenda,
		user,
		lessonTypeFilter,
	} = useAgendaViewController(props);

	if (loading) {
		return <PageSkeleton variant="agenda" className="h-full min-h-0" />;
	}

	return (
		<div className="flex h-full min-h-0 flex-col gap-4">
			<AgendaCalendarPanel
				calendarProps={calendarProps}
				currentView={ui.currentView}
				currentDate={ui.currentDate}
				isFullscreen={ui.isFullscreen}
				onFullscreenChange={ui.setIsFullscreen}
				lessonTypeFilter={lessonTypeFilter}
				canEdit={canEdit}
				onReload={handlers.reloadAgendaWithFeedback}
				highlightedEventId={ui.highlightedEventId}
			/>
			<AgendaViewDialogs
				ui={ui}
				derived={derived}
				agendaUserId={agendaUserId}
				canEdit={canEdit}
				canManageAgenda={canManageAgenda}
				user={user}
				reloadAgenda={handlers.reloadAgenda}
				handleEventDrop={handlers.handleEventDrop}
				handleCancelLesson={handlers.handleCancelLesson}
			/>
		</div>
	);
}
