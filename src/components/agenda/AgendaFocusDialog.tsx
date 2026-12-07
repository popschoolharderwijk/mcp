import { type ReactNode, useState } from 'react';
import { AgendaView } from '@/components/agenda/AgendaView';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/useAuth';
import { parseDbDateValue } from '@/lib/date/datePickerHelpers';
import { getDisplayName } from '@/lib/display-name';
import { cn } from '@/lib/utils';
import type { UserOptional } from '@/types/users';

function agendaFocusDialogTitle(profile: UserOptional | null | undefined): string {
	const displayName = getDisplayName(profile ?? {});
	if (!displayName) return 'Agenda';
	return `Agenda · ${displayName}`;
}

const agendaFocusLinkClassName =
	'text-left text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-sm';

interface AgendaFocusTarget {
	userId: string;
	profile?: UserOptional | null;
	focusDate: string;
	/** Clock time (`HH:mm` / `HH:mm:ss`) used for the first time-grid scroll. */
	focusStartTime?: string | null;
	focusEventId?: string | null;
	/** When agenda_event_id is missing, resolve the calendar row via trial_lessons.id. */
	focusTrialId?: string | null;
}

function resolveFocusScrollToTime(focusDate: string, focusStartTime?: string | null): Date | null {
	if (!focusStartTime) return null;
	const scrollToTime = new Date(`${focusDate}T${focusStartTime}`);
	return Number.isNaN(scrollToTime.getTime()) ? null : scrollToTime;
}

interface AgendaFocusDialogProps extends AgendaFocusTarget {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onAgendaChanged?: () => void;
}

/** Modal calendar for one user, focused on a specific appointment date/event. */
function AgendaFocusDialog({
	open,
	onOpenChange,
	userId,
	profile,
	focusDate,
	focusStartTime,
	focusEventId,
	focusTrialId,
	onAgendaChanged,
}: AgendaFocusDialogProps) {
	const { user, isPrivileged } = useAuth();
	const initialDate = parseDbDateValue(focusDate);
	const initialScrollToTime = resolveFocusScrollToTime(focusDate, focusStartTime);
	const canEdit = isPrivileged || user?.id === userId;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="flex h-[min(90dvh,44rem)] w-full max-w-5xl flex-col gap-4 overflow-hidden">
				<DialogHeader>
					<DialogTitle>{agendaFocusDialogTitle(profile)}</DialogTitle>
					<DialogDescription className="sr-only">Agenda van deze gebruiker.</DialogDescription>
				</DialogHeader>
				<div className="min-h-0 flex-1 overflow-hidden">
					{open ? (
						<AgendaView
							userId={userId}
							canEdit={canEdit}
							layout="embedded"
							initialDate={initialDate}
							initialScrollToTime={initialScrollToTime}
							initialEventId={focusEventId}
							initialTrialId={focusTrialId}
							onAgendaChanged={onAgendaChanged}
						/>
					) : null}
				</div>
			</DialogContent>
		</Dialog>
	);
}

interface AgendaFocusTriggerProps extends AgendaFocusTarget {
	children: ReactNode;
	className?: string;
	onAgendaChanged?: () => void;
}

/** Clickable label that opens {@link AgendaFocusDialog}. */
export function AgendaFocusTrigger({
	children,
	className,
	userId,
	profile,
	focusDate,
	focusStartTime,
	focusEventId,
	focusTrialId,
	onAgendaChanged,
}: AgendaFocusTriggerProps) {
	const [open, setOpen] = useState(false);

	return (
		<>
			<button
				type="button"
				className={cn(agendaFocusLinkClassName, className)}
				onClick={(event) => {
					event.stopPropagation();
					setOpen(true);
				}}
			>
				{children}
			</button>
			<AgendaFocusDialog
				open={open}
				onOpenChange={setOpen}
				userId={userId}
				profile={profile}
				focusDate={focusDate}
				focusStartTime={focusStartTime}
				focusEventId={focusEventId}
				focusTrialId={focusTrialId}
				onAgendaChanged={onAgendaChanged}
			/>
		</>
	);
}
