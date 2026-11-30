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
