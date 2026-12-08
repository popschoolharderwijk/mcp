import type { ReactNode } from 'react';
import { AgendaFocusTrigger } from '@/components/agenda/AgendaFocusDialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { UserDisplay } from '@/components/ui/user-display';
import { agreementRoomDisplayLabel } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import { formatLessonDurationLabel } from '@/lib/lessons/lessonScheduleSummaryHelpers';
import type { UserOptional } from '@/types/users';

export interface LessonScheduleAgendaFocus {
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
	onAgendaChanged?: () => void;
	/** Optional actions aligned with the Docent row (e.g. edit). */
	teacherActions?: ReactNode;
}

function LessonScheduleValue({
	scheduleLabel,
	teacherUserId,
	teacher,
	agendaFocus,
	onAgendaChanged,
}: {
	scheduleLabel: string;
	teacherUserId: string | null | undefined;
	teacher: UserOptional | null | undefined;
	agendaFocus: LessonScheduleAgendaFocus | null | undefined;
	onAgendaChanged?: () => void;
}) {
	if (!teacherUserId || !agendaFocus?.focusDate) {
		return <>{scheduleLabel}</>;
	}

	return (
		<AgendaFocusTrigger
			userId={teacherUserId}
			profile={teacher}
			focusDate={agendaFocus.focusDate}
			focusStartTime={agendaFocus.focusStartTime}
			focusEventId={agendaFocus.focusEventId}
			focusTrialId={agendaFocus.focusTrialId}
			onAgendaChanged={onAgendaChanged}
		>
			{scheduleLabel}
		</AgendaFocusTrigger>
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
	onAgendaChanged,
	teacherActions,
}: LessonScheduleSummaryProps) {
	return (
		<div className="space-y-4">
			<div className="flex items-start justify-between gap-3">
				<DetailField label="Docent" className="min-w-0 flex-1">
					{teacher ? <UserDisplay kind="teacher" profile={teacher} /> : null}
				</DetailField>
				{teacherActions}
			</div>
			<DetailFields columns={1} className="sm:grid-cols-3">
				<DetailField label={scheduleFieldLabel}>
					<LessonScheduleValue
						scheduleLabel={scheduleLabel}
						teacherUserId={teacherUserId}
						teacher={teacher}
						agendaFocus={agendaFocus}
						onAgendaChanged={onAgendaChanged}
					/>
				</DetailField>
				<DetailField label="Duur">{formatLessonDurationLabel(durationMinutes)}</DetailField>
				<DetailField label="Locatie">{agreementRoomDisplayLabel(roomName)}</DetailField>
			</DetailFields>
		</div>
	);
}
