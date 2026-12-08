import { useEffect, useMemo, useState } from 'react';
import { LuCalendar, LuCalendarOff, LuCalendarPlus, LuCheck, LuPlus, LuTrash2, LuUndo2, LuX } from 'react-icons/lu';
import { Navigate, useNavigate } from 'react-router-dom';
import { SignupRequestDialogBody, type SignupRequestDialogTab } from '@/components/students/SignupRequestDialogBody';
import { ScheduleTrialLessonDialog } from '@/components/trial-lessons/ScheduleTrialLessonDialog';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DataTable } from '@/components/ui/data-table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DialogActionFooter, type DialogActionFooterItem } from '@/components/ui/dialog-action-footer';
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
	resolveSignupRequestDialogInitialTab,
	resolveSignupRequestsPageGate,
} from '@/lib/signup-requests/signupRequestsPageShellHelpers';
import {
	listSignupRequestDialogActions,
	listSignupRequestDialogTrialActions,
	type SignupRequestAudience,
	type SignupRequestDialogActionId,
} from '@/lib/signup-requests/signupRequestsTableFormatters';
import { formatSignupRequestDialogTitle } from '@/lib/students/signupRequestDialogHelpers';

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
	unmark_given: 'rejected',
	process: 'agreement_created',
} as const satisfies Record<SignupRequestDialogActionId, SignupRequestStatus>;

const SIGNUP_DIALOG_ACTION_COPY = {
	delete: { label: 'Verwijderen', variant: 'outline' as const, icon: LuTrash2 },
	reject: { label: 'Afwijzen', variant: 'outline' as const, icon: LuX },
	trial: { label: 'Proefles inplannen', variant: 'default' as const, icon: LuCalendarPlus },
	cancel_trial: { label: 'Proefles annuleren', variant: 'outline' as const, icon: LuCalendarOff },
	mark_given: { label: 'Proefles gegeven', variant: 'outline' as const, icon: LuCheck },
	unmark_given: { label: 'Proefles niet gegeven', variant: 'outline' as const, icon: LuUndo2 },
	process: { label: 'Overeenkomst maken', variant: 'default' as const, icon: LuCalendar },
};

function signupRequestDialogTrialActionLabel(row: SignupRequestRowBase | null): string {
	if (row?.trial_cancelled_at != null) return 'Opnieuw proefles inplannen';
	return SIGNUP_DIALOG_ACTION_COPY.trial.label;
}

function clickSignupRequestDialogAction(
	id: SignupRequestDialogActionId,
	row: SignupRequestRowBase | null,
	handlers: {
		onDelete: () => void;
		onReject: () => void;
		onScheduleTrial: (row: SignupRequestRowBase) => void;
		onCancelTrial: () => void;
		onMarkGiven: () => void;
		onUnmarkGiven: () => void;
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
		unmark_given: () => handlers.onUnmarkGiven(),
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
	onUnmarkGiven: () => void;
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
		label: action.id === 'trial' ? signupRequestDialogTrialActionLabel(row) : copy.label,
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
	audience: SignupRequestAudience,
	handlers: SignupRequestDialogHandlers,
): DialogActionFooterItem[] {
	return listSignupRequestDialogActions(row, busyId, audience).map((action) =>
		toSignupRequestDialogActionItem(action, row, handlers),
	);
}

function buildSignupRequestDialogTrialActions(
	row: SignupRequestRowBase | null,
	busyId: string | null,
	audience: SignupRequestAudience,
	handlers: SignupRequestDialogHandlers,
): DialogActionFooterItem[] {
	return listSignupRequestDialogTrialActions(row, busyId, audience).map((action) =>
		toSignupRequestDialogActionItem(action, row, handlers),
	);
}

function buildTabScopedSignupDialogActions(
	tab: SignupRequestDialogTab,
	row: SignupRequestRowBase | null,
	busyId: string | null,
	audience: SignupRequestAudience,
	handlers: SignupRequestDialogHandlers,
): DialogActionFooterItem[] {
	if (tab === 'signup') {
		return buildSignupRequestDialogFooterActions(row, busyId, audience, handlers);
	}
	return buildSignupRequestDialogTrialActions(row, busyId, audience, handlers);
}

function signupRequestDialogTitleFromRow(row: SignupRequestRowBase | null): string {
	if (!row) return formatSignupRequestDialogTitle({});
	const applicant = row.applicant;
	if (applicant) {
		return formatSignupRequestDialogTitle({
			firstName: applicant.first_name,
			lastName: applicant.last_name,
			lessonTypeName: row.lesson_type_name,
		});
	}
	return formatSignupRequestDialogTitle({
		firstName: row.first_name,
		lastName: row.last_name,
		lessonTypeName: row.lesson_type_name,
	});
}

function SignupRequestDialogBodySlot({
	row,
	tab,
	onTabChange,
	onAgendaChanged,
}: {
	row: SignupRequestRowBase | null;
	tab: SignupRequestDialogTab;
	onTabChange: (tab: SignupRequestDialogTab) => void;
	onAgendaChanged?: () => void;
}) {
	if (!row) return null;
	return (
		<SignupRequestDialogBody request={row} tab={tab} onTabChange={onTabChange} onAgendaChanged={onAgendaChanged} />
	);
}

function SignupRequestActionsDialog({
	row,
	busyId,
	audience,
	tab,
	onTabChange,
	onOpenChange,
	handlers,
	onAgendaChanged,
}: {
	row: SignupRequestRowBase | null;
	busyId: string | null;
	audience: SignupRequestAudience;
	tab: SignupRequestDialogTab;
	onTabChange: (tab: SignupRequestDialogTab) => void;
	onOpenChange: (open: boolean) => void;
	handlers: SignupRequestDialogHandlers;
	onAgendaChanged?: () => void;
}) {
	const footerActions = buildTabScopedSignupDialogActions(tab, row, busyId, audience, handlers);
	return (
		<Dialog open={row !== null} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-2xl">
				<DialogHeader>
					<DialogTitle>{signupRequestDialogTitleFromRow(row)}</DialogTitle>
				</DialogHeader>
				<SignupRequestDialogBodySlot
					row={row}
					tab={tab}
					onTabChange={onTabChange}
					onAgendaChanged={onAgendaChanged}
				/>
				<DialogActionFooter actions={footerActions} onClose={() => onOpenChange(false)} />
			</DialogContent>
		</Dialog>
	);
}

function resolveSignupRequestAudience(isPrivileged: boolean): SignupRequestAudience {
	return isPrivileged ? 'staff' : 'teacher';
}

function staffLooseScheduleAction(audience: SignupRequestAudience, onClick: () => void) {
	if (audience !== 'staff') return undefined;
	return (
		<Button onClick={onClick}>
			<LuPlus className="mr-2 h-4 w-4" />
			Proefles inplannen
		</Button>
	);
}

function runSignupRejectChoice(
	choice: SignupRejectChoice,
	deleteSelected: () => Promise<unknown>,
	rejectSelected: () => Promise<unknown>,
) {
	if (choice === 'delete') {
		void deleteSelected().catch(() => {});
		return;
	}
	void rejectSelected().catch(() => {});
}

type SignupRequestsPageController = ReturnType<typeof useSignupRequestsPageController>;

function resetSignupRequestConfirmDialogs(
	setConfirmDelete: (open: boolean) => void,
	setConfirmRejectChoice: (open: boolean) => void,
	setConfirmCancelTrial: (open: boolean) => void,
) {
	setConfirmDelete(false);
	setConfirmRejectChoice(false);
	setConfirmCancelTrial(false);
}

function isScheduleTrialDialogOpen(trialFor: SignupRequestRowBase | null, openLooseSchedule: boolean): boolean {
	return trialFor !== null || openLooseSchedule;
}

function SignupRequestsStaffScheduleDialog({
	audience,
	controller,
	setDetailTab,
}: {
	audience: SignupRequestAudience;
	controller: SignupRequestsPageController;
	setDetailTab: (tab: SignupRequestDialogTab) => void;
}) {
	const scheduleTrialSignupRequest = useMemo(
		() => buildScheduleTrialSignupRequestPayload(controller.trialFor),
		[controller.trialFor],
	);
	if (audience !== 'staff') return null;
	return (
		<ScheduleTrialLessonDialog
			open={isScheduleTrialDialogOpen(controller.trialFor, controller.openLooseSchedule)}
			onOpenChange={(open) => {
				if (!open) {
					controller.setTrialFor(null);
					controller.setOpenLooseSchedule(false);
				}
			}}
			signupRequest={scheduleTrialSignupRequest}
			onScheduled={() => {
				const scheduledFromSignup = controller.trialFor != null;
				controller.setTrialFor(null);
				controller.setOpenLooseSchedule(false);
				if (scheduledFromSignup) {
					setDetailTab('trial');
					controller.refreshSignupRequestsQuietly();
					return;
				}
				controller.loadSignupRequests();
			}}
		/>
	);
}

function SignupRequestsPageDialogs({
	audience,
	controller,
	view,
	detailTab,
	setDetailTab,
}: {
	audience: SignupRequestAudience;
	controller: SignupRequestsPageController;
	view: SignupRequestsView;
	detailTab: SignupRequestDialogTab;
	setDetailTab: (tab: SignupRequestDialogTab) => void;
}) {
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [confirmRejectChoice, setConfirmRejectChoice] = useState(false);
	const [confirmCancelTrial, setConfirmCancelTrial] = useState(false);
	const handlers: SignupRequestDialogHandlers = {
		onDelete: () => setConfirmDelete(true),
		onReject: () => setConfirmRejectChoice(true),
		onScheduleTrial: (row) => {
			controller.setTrialFor(row);
		},
		onCancelTrial: () => setConfirmCancelTrial(true),
		onMarkGiven: () => {
			void controller.markGivenSelected().catch(() => {});
		},
		onUnmarkGiven: () => {
			void controller.unmarkGivenSelected().catch(() => {});
		},
		onProcess: () => {
			void controller.processSelected().catch(() => {});
		},
	};

	return (
		<>
			<SignupRequestActionsDialog
				row={controller.selected}
				busyId={controller.busyId}
				audience={audience}
				tab={detailTab}
				onTabChange={setDetailTab}
				onOpenChange={(open) => {
					if (!open) {
						controller.setSelected(null);
						setDetailTab(resolveSignupRequestDialogInitialTab(view));
						resetSignupRequestConfirmDialogs(
							setConfirmDelete,
							setConfirmRejectChoice,
							setConfirmCancelTrial,
						);
					}
				}}
				handlers={handlers}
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
				onConfirm={(choice) =>
					runSignupRejectChoice(choice, controller.deleteSelected, controller.rejectSelected)
				}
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
			<SignupRequestsStaffScheduleDialog
				audience={audience}
				controller={controller}
				setDetailTab={setDetailTab}
			/>
		</>
	);
}

function buildSignupRequestSearchFields(includeTrialTeacher: boolean) {
	const fields: Array<(row: SignupRequestRowBase) => string | null | undefined> = [
		(row) => row.first_name,
		(row) => row.last_name,
		(row) => row.email,
		(row) => row.applicant?.first_name,
		(row) => row.applicant?.last_name,
		(row) => row.applicant?.email,
		(row) => row.lesson_type_name,
		(row) => row.option_label,
	];
	if (includeTrialTeacher) {
		fields.push(
			(row) => row.trial_teacher?.first_name,
			(row) => row.trial_teacher?.last_name,
			(row) => row.trial_teacher?.email,
		);
	}
	fields.push((row) => SIGNUP_REQUEST_STATUS_LABELS[row.status]);
	return fields;
}

export function SignupRequestsPage({ view }: { view: SignupRequestsView }) {
	const { isPrivileged, isTeacher, isLoading } = useAuth();
	const navigate = useNavigate();
	const [statusFilter, setStatusFilter] = useState<string | null>(() => getDefaultSignupStatusFilter());
	const [searchQuery, setSearchQuery] = useState('');
	const [detailTab, setDetailTab] = useState<SignupRequestDialogTab>(() =>
		resolveSignupRequestDialogInitialTab(view),
	);
	const audience = resolveSignupRequestAudience(isPrivileged);
	const includeTrialTeacherSearch = audience === 'staff';
	const controller = useSignupRequestsPageController({
		view,
		isPrivileged,
		isTeacher,
		navigate,
		setDetailTab,
	});
	const visibleRows = controller.rows.filter((row) => signupRequestMatchesStatusFilter(row.status, statusFilter));
	const pageGate = resolveSignupRequestsPageGate(isLoading, isPrivileged, { view, isTeacher });
	const emptyMessage = resolveSignupRequestsEmptyMessage(view, statusFilter);

	if (pageGate === 'loading') return null;
	if (pageGate === 'denied') return <Navigate to="/" replace />;

	return (
		<>
			<NavPageShell
				item={resolveSignupRequestsNavItem(view)}
				actions={staffLooseScheduleAction(audience, () => controller.setOpenLooseSchedule(true))}
			>
				<DataTable
					columns={controller.columns}
					data={visibleRows}
					loading={controller.loading}
					searchQuery={searchQuery}
					onSearchChange={setSearchQuery}
					searchPlaceholder={
						includeTrialTeacherSearch
							? 'Zoeken op naam, e-mail, lessoort of docent...'
							: 'Zoeken op naam, e-mail of lessoort...'
					}
					searchFields={buildSignupRequestSearchFields(includeTrialTeacherSearch)}
					getRowKey={(row) => row.id}
					emptyMessage={emptyMessage}
					initialSortColumn={resolveSignupRequestsInitialSortColumn(view)}
					initialSortDirection="desc"
					quickFilter={[buildSignupRequestStatusQuickFilter(view, statusFilter, setStatusFilter)]}
					rowActions={{
						onEdit: (row) => {
							setDetailTab(resolveSignupRequestDialogInitialTab(view));
							controller.setSelected(row);
						},
					}}
				/>
			</NavPageShell>
			<SignupRequestsPageDialogs
				audience={audience}
				controller={controller}
				view={view}
				detailTab={detailTab}
				setDetailTab={setDetailTab}
			/>
		</>
	);
}
