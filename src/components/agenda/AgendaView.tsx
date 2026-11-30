import { AgendaCalendarPanel } from '@/components/agenda/AgendaCalendarPanel';
import { AgendaViewDialogs } from '@/components/agenda/AgendaViewDialogs';
import { useAgendaViewController } from '@/components/agenda/useAgendaViewController';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { cn } from '@/lib/utils';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';

export interface AgendaViewProps {
	userId?: string;
	canEdit?: boolean;
	/** Page fills the viewport; embedded fits dialogs/peek panels. */
	layout?: 'page' | 'embedded';
}

export function AgendaView(props: AgendaViewProps = {}) {
	const { layout = 'page' } = props;
	const { ui, derived, handlers, calendarProps, loading, canEdit, canManageAgenda, user, lessonTypeFilter } =
		useAgendaViewController(props);

	if (loading) {
		return <PageSkeleton variant="agenda" className={layout === 'embedded' ? 'h-full min-h-0' : undefined} />;
	}

	return (
		<div
			className={cn(
				'flex flex-col gap-4',
				layout === 'embedded' ? 'h-full min-h-0' : 'h-[calc(100dvh-112px)] min-h-[640px]',
			)}
		>
			<AgendaCalendarPanel
				calendarProps={calendarProps}
				currentView={ui.currentView}
				currentDate={ui.currentDate}
				isFullscreen={ui.isFullscreen}
				onFullscreenChange={ui.setIsFullscreen}
				lessonTypeFilter={lessonTypeFilter}
				canEdit={canEdit}
			/>
			<AgendaViewDialogs
				ui={ui}
				derived={derived}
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
