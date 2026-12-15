import type { ReactNode } from 'react';
import { AgendaFocusTrigger } from '@/components/agenda/AgendaFocusDialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { UserDisplay, UserDisplayStatic } from '@/components/ui/user-display';
import { agreementRoomDisplayLabel } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import type { UserOptional } from '@/types/users';

interface LessonScheduleAgendaFocus {
	focusDate: string;
	focusStartTime?: string | null;
	focusEventId?: string | null;
	focusTrialId?: string | null;
}

interface LessonScheduleSummaryProps {
	teacher: UserOptional | null | undefined;
	teacherUserId: string | null | undefined;
	/** Field label above the schedule value (e.g. "Datum en tijd" or "Tijdslot"). */
	scheduleFieldLabel: string;
	/** Visible schedule text (date+time or weekday+time). */
	scheduleLabel: string;
	durationMinutes: number | null | undefined;
	roomName: string | null | undefined;
	agendaFocus?: LessonScheduleAgendaFocus | null;
	/** Whose agenda to open; defaults to teacherUserId. Pass null to disable agenda focus. */
	agendaUserId?: string | null;
	/** When false, teacher name is not clickable (no profile peek). Default true. */
	teacherInteractive?: boolean;
	onAgendaChanged?: () => void;
	/** Optional actions aligned with the Docent row (e.g. edit). */
	teacherActions?: ReactNode;
}

function TeacherScheduleDisplay({
	teacher,
	interactive,
}: {
	teacher: UserOptional | null | undefined;
	interactive: boolean;
}) {
	if (!teacher) return null;
	if (!interactive) return <UserDisplayStatic profile={teacher} />;
	return <UserDisplay kind="teacher" profile={teacher} />;
}

function durationLabel(durationMinutes: number | null | undefined): string | null {
	if (durationMinutes == null) return null;
	return `${durationMinutes} min`;
}

function LinkedScheduleLabel(props: {
	scheduleLabel: string;
	agendaUserId: string;
	teacherUserId: string | null | undefined;
	teacher: UserOptional | null | undefined;
	agendaFocus: LessonScheduleAgendaFocus;
	onAgendaChanged?: () => void;
}) {
	return (
		<AgendaFocusTrigger
			userId={props.agendaUserId}
			profile={props.agendaUserId === props.teacherUserId ? props.teacher : undefined}
			focusDate={props.agendaFocus.focusDate}
			focusStartTime={props.agendaFocus.focusStartTime}
			focusEventId={props.agendaFocus.focusEventId}
			focusTrialId={props.agendaFocus.focusTrialId}
			onAgendaChanged={props.onAgendaChanged}
		>
			{props.scheduleLabel}
		</AgendaFocusTrigger>
	);
}

function ScheduleLabelValue(props: {
	scheduleLabel: string;
	agendaUserId: string | null | undefined;
	teacherUserId: string | null | undefined;
	teacher: UserOptional | null | undefined;
	agendaFocus: LessonScheduleAgendaFocus | null | undefined;
	onAgendaChanged?: () => void;
}) {
	const focus = props.agendaFocus;
	if (!props.agendaUserId || !focus?.focusDate) {
		return <>{props.scheduleLabel}</>;
	}
	return (
		<LinkedScheduleLabel
			scheduleLabel={props.scheduleLabel}
			agendaUserId={props.agendaUserId}
			teacherUserId={props.teacherUserId}
			teacher={props.teacher}
			agendaFocus={focus}
			onAgendaChanged={props.onAgendaChanged}
		/>
	);
}

/** Docent + schedule (with optional agenda focus) + duration + room — shared by trial and agreement UIs. */
export function LessonScheduleSummary({
	teacher,
	teacherUserId,
	scheduleFieldLabel,
	scheduleLabel,
	durationMinutes,
	roomName,
	agendaFocus,
	agendaUserId,
	teacherInteractive = true,
	onAgendaChanged,
	teacherActions,
}: LessonScheduleSummaryProps) {
	const resolvedAgendaUserId = agendaUserId === undefined ? teacherUserId : agendaUserId;

	return (
		<div className="space-y-4">
			<DetailField label="Docent" actions={teacherActions}>
				<TeacherScheduleDisplay teacher={teacher} interactive={teacherInteractive} />
			</DetailField>
			<DetailFields columns={1} className="sm:grid-cols-3">
				<DetailField label={scheduleFieldLabel}>
					<ScheduleLabelValue
						scheduleLabel={scheduleLabel}
						agendaUserId={resolvedAgendaUserId}
						teacherUserId={teacherUserId}
						teacher={teacher}
						agendaFocus={agendaFocus}
						onAgendaChanged={onAgendaChanged}
					/>
				</DetailField>
				<DetailField label="Duur">{durationLabel(durationMinutes)}</DetailField>
				<DetailField label="Locatie">{agreementRoomDisplayLabel(roomName)}</DetailField>
			</DetailFields>
		</div>
	);
}
