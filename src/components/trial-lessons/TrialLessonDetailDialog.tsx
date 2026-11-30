import { useState } from 'react';
import { LuBan, LuCalendarCheck, LuFileText } from 'react-icons/lu';
import { PersonProfileDialog, type PersonProfileKind } from '@/components/profile/PersonProfileDialog';
import { TrialStatusIndicator } from '@/components/trial-lessons/TrialStatusIndicator';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { StatusTone } from '@/components/ui/status-indicator';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDateTimeLong, formatDbDateLong } from '@/lib/date/date-format';
import { formatTime } from '@/lib/time/time-format';
import type { EnrichedTrialLessonStaff } from '@/lib/trial-lessons/enrichTrialLessons';
import { getTrialStatusTone, type TrialLessonStatus } from '@/lib/trial-lessons/statusLabels';
import {
	listTrialLessonDialogActions,
	type TrialLessonDialogActionId,
	type TrialLessonDialogActionItem,
} from '@/lib/trial-lessons/trialLessonsPageHelpers';
import type { UserOptional } from '@/types/users';

type TrialPersonPeek = {
	kind: PersonProfileKind;
	userId: string;
	initialUser: UserOptional;
};

const TRIAL_DIALOG_ACTION_STATUS = {
	given: 'given',
	agreement: 'agreement_requested',
	cancel: 'cancelled',
} as const satisfies Record<TrialLessonDialogActionId, TrialLessonStatus>;

const STATUS_TONE_OUTLINE_CLASS: Record<StatusTone, string> = {
	muted: '',
	info: 'text-info-on-surface hover:bg-info-muted hover:text-info-on-surface',
	warning: 'text-warning-on-surface hover:bg-warning-muted hover:text-warning-on-surface',
	primary: 'text-primary-on-surface hover:bg-primary-muted hover:text-primary-on-surface',
	success: 'text-success-on-surface hover:bg-success-muted hover:text-success-on-surface',
	destructive: 'text-destructive-on-surface hover:bg-destructive-muted hover:text-destructive-on-surface',
};

const TRIAL_DIALOG_ACTION_COPY = {
	given: {
		label: 'Markeer als gegeven',
		variant: 'outline' as const,
		Icon: LuCalendarCheck,
	},
	agreement: {
		label: 'Overeenkomst',
		variant: 'default' as const,
		Icon: LuFileText,
	},
	cancel: {
		label: 'Proefles annuleren',
		variant: 'outline' as const,
		Icon: LuBan,
	},
};

function TrialLessonScheduledByField({
	row,
	onOpenCreatedBy,
}: {
	row: EnrichedTrialLessonStaff;
	onOpenCreatedBy: () => void;
}) {
	const scheduledAt = formatDateTimeLong(new Date(row.created_at));
	const scheduler = row.created_by ? row.created_by_profile : null;
	return (
		<DetailField
			className="col-span-2"
			label={scheduler ? `Ingepland op ${scheduledAt} door` : `Ingepland op ${scheduledAt}`}
			empty=""
		>
			{scheduler ? <UserDisplay profile={scheduler} onClick={onOpenCreatedBy} /> : null}
		</DetailField>
	);
}

function TrialLessonDetailBody({
	row,
	onOpenStudent,
	onOpenTeacher,
	onOpenCreatedBy,
}: {
	row: EnrichedTrialLessonStaff;
	onOpenStudent: () => void;
	onOpenTeacher: () => void;
	onOpenCreatedBy: () => void;
}) {
	return (
		<div className="space-y-4 py-2">
			<DetailFields>
				<DetailField className="col-span-2" label="Status">
					<TrialStatusIndicator status={row.status} audience="staff" />
				</DetailField>
				<DetailField label="Datum">
					{`${formatDbDateLong(row.scheduled_date)} · ${formatTime(row.scheduled_start_time)} · ${row.duration_minutes} min`}
				</DetailField>
				<DetailField label="Lessoort">{row.lesson_type_name}</DetailField>
				<DetailField className="col-span-2" label="Leerling">
					<UserDisplay profile={row.student} showEmail onClick={onOpenStudent} />
				</DetailField>
				<DetailField className="col-span-2" label="Docent">
					<UserDisplay profile={row.teacher} showEmail onClick={onOpenTeacher} />
				</DetailField>
				<TrialLessonScheduledByField row={row} onOpenCreatedBy={onOpenCreatedBy} />
			</DetailFields>
			{row.notes ? (
				<div className="border-t pt-4">
					<DetailField label="Opmerkingen">
						<span className="whitespace-pre-line">{row.notes}</span>
					</DetailField>
				</div>
			) : null}
		</div>
	);
}

function TrialLessonDialogActionButton({
	action,
	onClick,
}: {
	action: TrialLessonDialogActionItem;
	onClick: () => void;
}) {
	const copy = TRIAL_DIALOG_ACTION_COPY[action.id];
	const Icon = copy.Icon;
	const toneClass =
		copy.variant === 'outline'
			? STATUS_TONE_OUTLINE_CLASS[getTrialStatusTone(TRIAL_DIALOG_ACTION_STATUS[action.id])]
			: undefined;
	return (
		<Button type="button" variant={copy.variant} className={toneClass} onClick={onClick}>
			<Icon className="h-4 w-4 mr-2" />
			{copy.label}
		</Button>
	);
}

function clickTrialLessonDialogAction(
	id: TrialLessonDialogActionId,
	row: EnrichedTrialLessonStaff,
	handlers: {
		onSetStatus: (row: EnrichedTrialLessonStaff, status: EnrichedTrialLessonStaff['status']) => void;
		onConvert: (row: EnrichedTrialLessonStaff) => void;
		onRequestCancel: () => void;
	},
) {
	const run = {
		given: () => handlers.onSetStatus(row, 'given'),
		agreement: () => handlers.onConvert(row),
		cancel: () => handlers.onRequestCancel(),
	};
	run[id]();
}

function trialCancelDescription(row: EnrichedTrialLessonStaff): string {
	const studentName = [row.student.first_name, row.student.last_name].filter(Boolean).join(' ') || 'deze leerling';
	return `Weet je zeker dat je de proefles van ${studentName} op ${formatDbDateLong(row.scheduled_date)} om ${formatTime(row.scheduled_start_time)} wilt annuleren?`;
}

function TrialLessonDetailFooter({
	row,
	actions,
	onSetStatus,
	onConvert,
	onRequestCancel,
	onClose,
}: {
	row: EnrichedTrialLessonStaff;
	actions: TrialLessonDialogActionItem[];
	onSetStatus: (row: EnrichedTrialLessonStaff, status: EnrichedTrialLessonStaff['status']) => void;
	onConvert: (row: EnrichedTrialLessonStaff) => void;
	onRequestCancel: () => void;
	onClose: () => void;
}) {
	const hasActions = actions.length > 0;
	return (
		<DialogFooter
			className={`flex-wrap gap-2 sm:space-x-0 ${hasActions ? 'sm:justify-between' : 'sm:justify-end'}`}
		>
			{hasActions ? (
				<div className="flex flex-wrap gap-2 order-last sm:order-none">
					{actions.map((action) => (
						<TrialLessonDialogActionButton
							key={action.id}
							action={action}
							onClick={() =>
								clickTrialLessonDialogAction(action.id, row, {
									onSetStatus,
									onConvert,
									onRequestCancel,
								})
							}
						/>
					))}
				</div>
			) : null}
			<Button type="button" variant="outline" onClick={onClose}>
				Sluiten
			</Button>
		</DialogFooter>
	);
}

function TrialLessonCancelConfirmDialog({
	open,
	row,
	onOpenChange,
	onConfirmCancel,
}: {
	open: boolean;
	row: EnrichedTrialLessonStaff | null;
	onOpenChange: (open: boolean) => void;
	onConfirmCancel: (row: EnrichedTrialLessonStaff) => Promise<void>;
}) {
	return (
		<ConfirmDeleteDialog
			open={open}
			onOpenChange={onOpenChange}
			title="Proefles annuleren?"
			description={row ? trialCancelDescription(row) : ''}
			cancelLabel="Nee"
			confirmLabel="Ja, proefles annuleren"
			loadingLabel="Annuleren..."
			onConfirm={async () => {
				if (!row) return;
				await onConfirmCancel(row);
			}}
		/>
	);
}

interface TrialLessonDetailDialogProps {
	row: EnrichedTrialLessonStaff | null;
	onOpenChange: (open: boolean) => void;
	onSetStatus: (row: EnrichedTrialLessonStaff, status: EnrichedTrialLessonStaff['status']) => Promise<void>;
	onConvert: (row: EnrichedTrialLessonStaff) => void;
}

function TrialLessonDetailContent({
	row,
	onSetStatus,
	onConvert,
	onRequestCancel,
	onClose,
	onOpenStudent,
	onOpenTeacher,
	onOpenCreatedBy,
}: {
	row: EnrichedTrialLessonStaff;
	onSetStatus: (row: EnrichedTrialLessonStaff, status: EnrichedTrialLessonStaff['status']) => Promise<void>;
	onConvert: (row: EnrichedTrialLessonStaff) => void;
	onRequestCancel: () => void;
	onClose: () => void;
	onOpenStudent: () => void;
	onOpenTeacher: () => void;
	onOpenCreatedBy: () => void;
}) {
	return (
		<>
			<TrialLessonDetailBody
				row={row}
				onOpenStudent={onOpenStudent}
				onOpenTeacher={onOpenTeacher}
				onOpenCreatedBy={onOpenCreatedBy}
			/>
			<TrialLessonDetailFooter
				row={row}
				actions={listTrialLessonDialogActions(row.status)}
				onSetStatus={onSetStatus}
				onConvert={onConvert}
				onRequestCancel={onRequestCancel}
				onClose={onClose}
			/>
		</>
	);
}

export function TrialLessonDetailDialog({ row, onOpenChange, onSetStatus, onConvert }: TrialLessonDetailDialogProps) {
	const [confirmCancel, setConfirmCancel] = useState(false);
	const [personPeek, setPersonPeek] = useState<TrialPersonPeek | null>(null);

	return (
		<>
			<Dialog
				open={row !== null}
				onOpenChange={(open) => {
					setConfirmCancel(false);
					setPersonPeek(null);
					onOpenChange(open);
				}}
			>
				<DialogContent className="max-w-xl">
					<DialogHeader>
						<DialogTitle>Proefles</DialogTitle>
					</DialogHeader>
					{row ? (
						<TrialLessonDetailContent
							row={row}
							onSetStatus={onSetStatus}
							onConvert={onConvert}
							onRequestCancel={() => setConfirmCancel(true)}
							onClose={() => onOpenChange(false)}
							onOpenStudent={() =>
								setPersonPeek({
									kind: 'student',
									userId: row.student_user_id,
									initialUser: row.student,
								})
							}
							onOpenTeacher={() =>
								setPersonPeek({
									kind: 'teacher',
									userId: row.teacher_user_id,
									initialUser: row.teacher,
								})
							}
							onOpenCreatedBy={() => {
								if (!row.created_by || !row.created_by_profile) return;
								setPersonPeek({
									kind: 'user',
									userId: row.created_by,
									initialUser: row.created_by_profile,
								});
							}}
						/>
					) : null}
				</DialogContent>
			</Dialog>
			<TrialLessonCancelConfirmDialog
				open={confirmCancel}
				row={row}
				onOpenChange={setConfirmCancel}
				onConfirmCancel={(trial) => onSetStatus(trial, 'cancelled')}
			/>
			{personPeek ? (
				<PersonProfileDialog
					open
					onOpenChange={(open) => {
						if (!open) setPersonPeek(null);
					}}
					kind={personPeek.kind}
					userId={personPeek.userId}
					initialUser={personPeek.initialUser}
				/>
			) : null}
		</>
	);
}
