import { useState } from 'react';
import { LuBan, LuCalendarCheck, LuFileText } from 'react-icons/lu';
import { TrialStatusIndicator } from '@/components/trial-lessons/TrialStatusIndicator';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DetailField, DetailFields } from '@/components/ui/detail-field';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DialogActionFooter, type DialogActionFooterItem } from '@/components/ui/dialog-action-footer';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDateTimeLong, formatDbDateLong } from '@/lib/date/date-format';
import { formatTime } from '@/lib/time/time-format';
import type { EnrichedTrialLessonStaff } from '@/lib/trial-lessons/enrichTrialLessons';
import { getTrialStatusTone, type TrialLessonStatus } from '@/lib/trial-lessons/statusLabels';
import {
	listTrialLessonDialogActions,
	type TrialLessonDialogActionId,
} from '@/lib/trial-lessons/trialLessonsPageHelpers';

const TRIAL_DIALOG_ACTION_STATUS = {
	given: 'given',
	agreement: 'agreement_requested',
	cancel: 'cancelled',
} as const satisfies Record<TrialLessonDialogActionId, TrialLessonStatus>;

const TRIAL_DIALOG_ACTION_COPY = {
	given: {
		label: 'Markeer als gegeven',
		variant: 'outline' as const,
		icon: LuCalendarCheck,
	},
	agreement: {
		label: 'Overeenkomst',
		variant: 'default' as const,
		icon: LuFileText,
	},
	cancel: {
		label: 'Proefles annuleren',
		variant: 'outline' as const,
		icon: LuBan,
	},
};

function TrialLessonScheduledByField({ row }: { row: EnrichedTrialLessonStaff }) {
	const scheduledAt = formatDateTimeLong(new Date(row.created_at));
	const scheduler = row.created_by ? row.created_by_profile : null;
	return (
		<DetailField
			className="col-span-2"
			label={scheduler ? `Ingepland op ${scheduledAt} door` : `Ingepland op ${scheduledAt}`}
			empty=""
		>
			{scheduler ? <UserDisplay kind="user" profile={scheduler} /> : null}
		</DetailField>
	);
}

function TrialLessonDetailBody({ row }: { row: EnrichedTrialLessonStaff }) {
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
					<UserDisplay kind="student" profile={row.student} showEmail />
				</DetailField>
				<DetailField className="col-span-2" label="Docent">
					<UserDisplay kind="teacher" profile={row.teacher} showEmail />
				</DetailField>
				<TrialLessonScheduledByField row={row} />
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

function buildTrialLessonDialogFooterActions(
	row: EnrichedTrialLessonStaff,
	handlers: {
		onSetStatus: (row: EnrichedTrialLessonStaff, status: EnrichedTrialLessonStaff['status']) => void;
		onConvert: (row: EnrichedTrialLessonStaff) => void;
		onRequestCancel: () => void;
	},
): DialogActionFooterItem[] {
	return listTrialLessonDialogActions(row.status).map((action) => {
		const copy = TRIAL_DIALOG_ACTION_COPY[action.id];
		return {
			id: action.id,
			label: copy.label,
			icon: copy.icon,
			variant: copy.variant,
			tone: copy.variant === 'outline' ? getTrialStatusTone(TRIAL_DIALOG_ACTION_STATUS[action.id]) : undefined,
			onClick: () => clickTrialLessonDialogAction(action.id, row, handlers),
		};
	});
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
}: {
	row: EnrichedTrialLessonStaff;
	onSetStatus: (row: EnrichedTrialLessonStaff, status: EnrichedTrialLessonStaff['status']) => Promise<void>;
	onConvert: (row: EnrichedTrialLessonStaff) => void;
	onRequestCancel: () => void;
	onClose: () => void;
}) {
	return (
		<>
			<TrialLessonDetailBody row={row} />
			<DialogActionFooter
				actions={buildTrialLessonDialogFooterActions(row, {
					onSetStatus,
					onConvert,
					onRequestCancel,
				})}
				onClose={onClose}
			/>
		</>
	);
}

export function TrialLessonDetailDialog({ row, onOpenChange, onSetStatus, onConvert }: TrialLessonDetailDialogProps) {
	const [confirmCancel, setConfirmCancel] = useState(false);

	return (
		<>
			<Dialog
				open={row !== null}
				onOpenChange={(open) => {
					setConfirmCancel(false);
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
		</>
	);
}
