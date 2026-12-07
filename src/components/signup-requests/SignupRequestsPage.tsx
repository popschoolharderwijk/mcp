import { useEffect, useMemo, useState } from 'react';
import { LuCalendar, LuCalendarOff, LuCalendarPlus, LuCheck, LuPlus, LuTrash2, LuX } from 'react-icons/lu';
import { Navigate, useNavigate } from 'react-router-dom';
import { SignupRequestDialogBody } from '@/components/students/SignupRequestDialogBody';
import { ScheduleTrialLessonDialog } from '@/components/trial-lessons/ScheduleTrialLessonDialog';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DataTable } from '@/components/ui/data-table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
	DialogActionButton,
	DialogActionFooter,
	type DialogActionFooterItem,
} from '@/components/ui/dialog-action-footer';
import { Label } from '@/components/ui/label';
import { NavPageShell } from '@/components/ui/nav-page-shell';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useAuth } from '@/hooks/useAuth';
import { useSignupRequestsPageController } from '@/hooks/useSignupRequestsPageController';
import {
	getDefaultSignupStatusFilter,
	getSignupRequestStatusTone,
	SIGNUP_REQUEST_STATUS_LABELS,
	type SignupRequestStatus,
	type SignupRequestsView,
	signupRequestMatchesStatusFilter,
} from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import {
	buildScheduleTrialSignupRequestPayload,
	buildSignupRequestStatusQuickFilter,
	resolveSignupRequestsPageGate,
} from '@/lib/signup-requests/signupRequestsPageShellHelpers';
import {
	listSignupRequestDialogActions,
	listSignupRequestDialogTrialActions,
	type SignupRequestDialogActionId,
} from '@/lib/signup-requests/signupRequestsTableFormatters';

type SignupRejectChoice = 'reject' | 'delete';

function signupDeleteDescription(row: SignupRequestRowBase | null): string {
	if (!row) return '';
	return `Weet je zeker dat je de aanmelding van ${row.first_name} ${row.last_name} wilt verwijderen?`;
}

function signupRejectChoiceDescription(row: SignupRequestRowBase | null): string {
	if (!row) return '';
	return `Wat wil je doen met de aanmelding van ${row.first_name} ${row.last_name}?`;
}

function signupCancelTrialDescription(row: SignupRequestRowBase | null): string {
	if (!row) return '';
	return `Weet je zeker dat je de proefles van ${row.first_name} ${row.last_name} wilt annuleren?`;
}

function SignupRejectChoiceDialog({
	open,
	onOpenChange,
	row,
	onConfirm,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	row: SignupRequestRowBase | null;
	onConfirm: (choice: SignupRejectChoice) => void;
}) {
	const [choice, setChoice] = useState<SignupRejectChoice>('reject');

	useEffect(() => {
		if (open) setChoice('reject');
	}, [open]);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[400px]">
				<DialogHeader>
					<DialogTitle>Aanmelding afwijzen?</DialogTitle>
				</DialogHeader>
				<p className="text-sm text-muted-foreground">{signupRejectChoiceDescription(row)}</p>
				<RadioGroup
					value={choice}
					onValueChange={(value) => setChoice(value as SignupRejectChoice)}
					className="gap-3"
				>
					<div className="flex items-center space-x-3">
						<RadioGroupItem value="reject" id="signup-reject-only" />
						<Label htmlFor="signup-reject-only" className="font-normal cursor-pointer">
							Alleen afwijzen
						</Label>
					</div>
					<div className="flex items-center space-x-3">
						<RadioGroupItem value="delete" id="signup-reject-delete" />
						<Label htmlFor="signup-reject-delete" className="font-normal cursor-pointer">
							Alles verwijderen
						</Label>
					</div>
				</RadioGroup>
				<DialogFooter className="gap-2 sm:gap-0">
					<Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
						Sluiten
					</Button>
					<Button
						type="button"
						variant={choice === 'delete' ? 'destructive' : 'default'}
						onClick={() => {
							onOpenChange(false);
							onConfirm(choice);
						}}
					>
						{choice === 'delete' ? 'Verwijderen' : 'Afwijzen'}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function resolveSignupRequestsEmptyMessage(view: SignupRequestsView, statusFilter: string | null): string {
	if (view !== 'trials') return 'Geen aanmeldingen gevonden.';
	if (statusFilter === 'open') return 'Geen open proeflessen.';
	return 'Geen proeflessen gevonden.';
}

function resolveSignupRequestsNavItem(view: SignupRequestsView): 'trialLessons' | 'signupRequests' {
	return view === 'trials' ? 'trialLessons' : 'signupRequests';
}

function resolveSignupRequestsInitialSortColumn(view: SignupRequestsView): 'trial_scheduled_date' | 'created_at' {
	return view === 'trials' ? 'trial_scheduled_date' : 'created_at';
}

const SIGNUP_DIALOG_ACTION_STATUS = {
	delete: 'rejected',
	reject: 'rejected',
	trial: 'trial_scheduled',
	cancel_trial: 'pending',
	mark_given: 'trial_given',
	process: 'agreement_created',
} as const satisfies Record<SignupRequestDialogActionId, SignupRequestStatus>;

const SIGNUP_DIALOG_ACTION_COPY = {
	delete: { label: 'Verwijderen', variant: 'outline' as const, icon: LuTrash2 },
	reject: { label: 'Afwijzen', variant: 'outline' as const, icon: LuX },
	trial: { label: 'Proefles inplannen', variant: 'outline' as const, icon: LuCalendarPlus },
	cancel_trial: { label: 'Proefles annuleren', variant: 'outline' as const, icon: LuCalendarOff },
	mark_given: { label: 'Proefles gegeven', variant: 'outline' as const, icon: LuCheck },
	process: { label: 'Overeenkomst maken', variant: 'default' as const, icon: LuCalendar },
};

function clickSignupRequestDialogAction(
	id: SignupRequestDialogActionId,
	row: SignupRequestRowBase | null,
	handlers: {
		onDelete: () => void;
		onReject: () => void;
		onScheduleTrial: (row: SignupRequestRowBase) => void;
		onCancelTrial: () => void;
		onMarkGiven: () => void;
		onProcess: () => void;
	},
) {
	const run = {
		delete: () => handlers.onDelete(),
		reject: () => handlers.onReject(),
		trial: () => {
			if (!row) return;
			handlers.onScheduleTrial(row);
		},
		cancel_trial: () => handlers.onCancelTrial(),
		mark_given: () => handlers.onMarkGiven(),
		process: () => handlers.onProcess(),
	};
	run[id]();
}

type SignupRequestDialogHandlers = {
	onDelete: () => void;
	onReject: () => void;
	onScheduleTrial: (row: SignupRequestRowBase) => void;
	onCancelTrial: () => void;
	onMarkGiven: () => void;
	onProcess: () => void;
};

function toSignupRequestDialogActionItem(
	action: { id: SignupRequestDialogActionId; disabled: boolean },
	row: SignupRequestRowBase | null,
	handlers: SignupRequestDialogHandlers,
): DialogActionFooterItem {
	const copy = SIGNUP_DIALOG_ACTION_COPY[action.id];
	return {
		id: action.id,
		label: copy.label,
		icon: copy.icon,
		variant: copy.variant,
		tone:
			copy.variant === 'outline' ? getSignupRequestStatusTone(SIGNUP_DIALOG_ACTION_STATUS[action.id]) : undefined,
		disabled: action.disabled,
		onClick: () => clickSignupRequestDialogAction(action.id, row, handlers),
	};
}

function buildSignupRequestDialogFooterActions(
	row: SignupRequestRowBase | null,
	busyId: string | null,
	handlers: SignupRequestDialogHandlers,
): DialogActionFooterItem[] {
	return listSignupRequestDialogActions(row, busyId).map((action) =>
		toSignupRequestDialogActionItem(action, row, handlers),
	);
}

function buildSignupRequestDialogTrialActions(
	row: SignupRequestRowBase | null,
	busyId: string | null,
	handlers: SignupRequestDialogHandlers,
): DialogActionFooterItem[] {
	return listSignupRequestDialogTrialActions(row, busyId).map((action) =>
		toSignupRequestDialogActionItem(action, row, handlers),
	);
}

function SignupRequestActionsDialog({
	row,
	busyId,
	onOpenChange,
	onDelete,
	onReject,
	onScheduleTrial,
	onCancelTrial,
	onMarkGiven,
	onProcess,
	onAgendaChanged,
}: {
	row: SignupRequestRowBase | null;
	busyId: string | null;
	onOpenChange: (open: boolean) => void;
	onDelete: () => void;
	onReject: () => void;
	onScheduleTrial: (row: SignupRequestRowBase) => void;
	onCancelTrial: () => void;
	onMarkGiven: () => void;
	onProcess: () => void;
	onAgendaChanged?: () => void;
}) {
	const handlers: SignupRequestDialogHandlers = {
		onDelete,
		onReject,
		onScheduleTrial,
		onCancelTrial,
		onMarkGiven,
		onProcess,
	};
	const trialActions = buildSignupRequestDialogTrialActions(row, busyId, handlers);
	return (
		<Dialog open={row !== null} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-2xl">
				<DialogHeader>
					<DialogTitle>Aanmelding</DialogTitle>
				</DialogHeader>
				{row ? (
					<SignupRequestDialogBody
						request={row}
						onAgendaChanged={onAgendaChanged}
						trialActions={
							trialActions.length > 0
								? trialActions.map((action) => <DialogActionButton key={action.id} action={action} />)
								: undefined
						}
					/>
				) : null}
				<DialogActionFooter
					actions={buildSignupRequestDialogFooterActions(row, busyId, handlers)}
					onClose={() => onOpenChange(false)}
				/>
			</DialogContent>
		</Dialog>
	);
}

export function SignupRequestsPage({ view }: { view: SignupRequestsView }) {
	const { isPrivileged, isLoading } = useAuth();
	const navigate = useNavigate();
	const [statusFilter, setStatusFilter] = useState<string | null>(() => getDefaultSignupStatusFilter());
	const [searchQuery, setSearchQuery] = useState('');
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [confirmRejectChoice, setConfirmRejectChoice] = useState(false);
	const [confirmCancelTrial, setConfirmCancelTrial] = useState(false);
	const controller = useSignupRequestsPageController({ view, isPrivileged, navigate });
	const scheduleTrialSignupRequest = useMemo(
		() => buildScheduleTrialSignupRequestPayload(controller.trialFor),
		[controller.trialFor],
	);
	const visibleRows = controller.rows.filter((row) => signupRequestMatchesStatusFilter(row.status, statusFilter));
	const pageGate = resolveSignupRequestsPageGate(isLoading, isPrivileged);
	const emptyMessage = resolveSignupRequestsEmptyMessage(view, statusFilter);

	if (pageGate === 'loading') return null;
	if (pageGate === 'denied') return <Navigate to="/" replace />;

	return (
		<>
			<NavPageShell
				item={resolveSignupRequestsNavItem(view)}
				actions={
					<Button onClick={() => controller.setOpenLooseSchedule(true)}>
						<LuPlus className="mr-2 h-4 w-4" />
						Proefles inplannen
					</Button>
				}
			>
				<DataTable
					columns={controller.columns}
					data={visibleRows}
					loading={controller.loading}
					searchQuery={searchQuery}
					onSearchChange={setSearchQuery}
					searchPlaceholder="Zoeken op naam, e-mail, lessoort of docent..."
					searchFields={[
						(row) => row.first_name,
						(row) => row.last_name,
						(row) => row.email,
						(row) => row.applicant?.first_name,
						(row) => row.applicant?.last_name,
						(row) => row.applicant?.email,
						(row) => row.lesson_type_name,
						(row) => row.option_label,
						(row) => row.trial_teacher?.first_name,
						(row) => row.trial_teacher?.last_name,
						(row) => row.trial_teacher?.email,
						(row) => SIGNUP_REQUEST_STATUS_LABELS[row.status],
					]}
					getRowKey={(row) => row.id}
					emptyMessage={emptyMessage}
					initialSortColumn={resolveSignupRequestsInitialSortColumn(view)}
					initialSortDirection="desc"
					quickFilter={[buildSignupRequestStatusQuickFilter(view, statusFilter, setStatusFilter)]}
					rowActions={{ onEdit: (row) => controller.setSelected(row) }}
				/>
			</NavPageShell>
			<SignupRequestActionsDialog
				row={controller.selected}
				busyId={controller.busyId}
				onOpenChange={(open) => {
					if (!open) {
						controller.setSelected(null);
						setConfirmDelete(false);
						setConfirmRejectChoice(false);
						setConfirmCancelTrial(false);
					}
				}}
				onDelete={() => setConfirmDelete(true)}
				onReject={() => setConfirmRejectChoice(true)}
				onScheduleTrial={(row) => {
					controller.setSelected(null);
					controller.setTrialFor(row);
				}}
				onCancelTrial={() => setConfirmCancelTrial(true)}
				onMarkGiven={() => {
					void controller.markGivenSelected().catch(() => {});
				}}
				onProcess={() => {
					void controller.processSelected().catch(() => {});
				}}
				onAgendaChanged={controller.refreshSignupRequestsQuietly}
			/>
			<ConfirmDeleteDialog
				open={confirmDelete}
				onOpenChange={setConfirmDelete}
				title="Aanmelding verwijderen"
				description={signupDeleteDescription(controller.selected)}
				onConfirm={controller.deleteSelected}
			/>
			<SignupRejectChoiceDialog
				open={confirmRejectChoice}
				onOpenChange={setConfirmRejectChoice}
				row={controller.selected}
				onConfirm={(choice) => {
					if (choice === 'delete') {
						void controller.deleteSelected().catch(() => {});
						return;
					}
					void controller.rejectSelected().catch(() => {});
				}}
			/>
			<ConfirmDeleteDialog
				open={confirmCancelTrial}
				onOpenChange={setConfirmCancelTrial}
				title="Proefles annuleren"
				description={signupCancelTrialDescription(controller.selected)}
				confirmLabel="Proefles annuleren"
				loadingLabel="Annuleren..."
				onConfirm={controller.cancelTrialSelected}
			/>
			<ScheduleTrialLessonDialog
				open={controller.trialFor !== null || controller.openLooseSchedule}
				onOpenChange={(open) => {
					if (!open) {
						controller.setTrialFor(null);
						controller.setOpenLooseSchedule(false);
					}
				}}
				signupRequest={scheduleTrialSignupRequest}
				onScheduled={() => {
					controller.setTrialFor(null);
					controller.setOpenLooseSchedule(false);
					controller.loadSignupRequests();
				}}
			/>
		</>
	);
}
