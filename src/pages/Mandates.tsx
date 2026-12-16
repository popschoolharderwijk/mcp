import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AgreementOverviewPanel } from '@/components/agreements/AgreementOverviewPanel';
import { StripeButton } from '@/components/stripe/StripeButton';
import { isValidEmail } from '@/components/students/studentFormTypes';
import { PaymentInviteSentIndicator } from '@/components/subscriptions/PaymentInviteSentIndicator';
import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import { Autocomplete } from '@/components/ui/autocomplete';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn, type SortDirection } from '@/components/ui/data-table';
import { DataTableDateCell, DataTableDbDateCell, dataTableDateColumnClass } from '@/components/ui/data-table-date-cell';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { LessonTypeBadgeList, lessonTypeBadgeItemsFromName } from '@/components/ui/lesson-type-badge-list';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton, SectionSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { SubmitButton } from '@/components/ui/submit-button';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { NAV_DESCRIPTIONS, NAV_LABELS } from '@/config/nav-items';
import { useAuth } from '@/hooks/useAuth';
import { type PaymentInviteBusyKind, useResendPaymentInvite } from '@/hooks/useResendPaymentInvite';
import { useServerPaginatedListState } from '@/hooks/useServerPaginatedListState';
import { supabase } from '@/integrations/supabase/client';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import { formatDbDateToUi } from '@/lib/date/date-format';
import { getDisplayName } from '@/lib/display-name';
import {
	type AwaitingMandateRow,
	buildMandateRecipientSuggestions,
	type MandateStatusRow,
	mandateStatusRowToInviteTarget,
	resolveMandateInviteSeedEmail,
} from '@/lib/subscriptions/awaitingMandateHelpers';
import {
	executeMandatesPaginatedLoad,
	fetchMandatesTabCounts,
	mapMandatesPaginatedAwaitingRow,
	mapMandatesPaginatedStatusRow,
	runMandatesPanelLoad,
} from '@/lib/subscriptions/awaitingMandateLoad';
import {
	buildMandatesTabItems,
	formatMandatesReconcileToast,
	isMandatesTabId,
	keepIfUnchanged,
	MANDATES_VISIBLE_POLL_MS,
	type MandatesTabCounts,
	type MandatesTabId,
	parseMandatesReconcileSummary,
	parseMandatesTab,
	resolveMandatesAccess,
	resolveMandatesTabRedirect,
	resolveMandatesTabRoute,
} from '@/lib/subscriptions/mandatesTabsHelpers';
import { resolveSubscriptionStatusIndicator } from '@/lib/subscriptions/subscriptionCardHelpers';
import { type AgreementLoadResult, loadAgreementDetail } from '@/pages/agreementWizardLoaders';

type MandateTablePerson = {
	student: AwaitingMandateRow['student'];
	lesson_type_name: string;
	start_date: string;
};

function buildSharedMandateColumns<T extends MandateTablePerson>(): DataTableColumn<T>[] {
	return [
		{
			key: 'student',
			label: 'Leerling',
			sortable: true,
			sortValue: (r) => getDisplayName(r.student),
			className: 'w-64 max-w-64 min-w-0',
			render: (r) => <UserDisplayStatic profile={r.student} showEmail />,
		},
		{
			key: 'lesson_type_name',
			label: 'Lestype',
			sortable: true,
			sortValue: (r) => r.lesson_type_name,
			render: (r) => <LessonTypeBadgeList lessonTypes={lessonTypeBadgeItemsFromName(r.lesson_type_name)} />,
		},
		{
			key: 'start_date',
			label: 'Startdatum',
			sortable: true,
			sortValue: (r) => r.start_date,
			className: dataTableDateColumnClass(),
			render: (r) => <DataTableDbDateCell value={r.start_date} />,
		},
	];
}

function buildPendingColumns(inviteSent: boolean): DataTableColumn<AwaitingMandateRow>[] {
	const columns: DataTableColumn<AwaitingMandateRow>[] = [
		...buildSharedMandateColumns<AwaitingMandateRow>(),
		{
			key: 'end_date',
			label: 'Einddatum',
			sortable: true,
			sortValue: (r) => r.end_date ?? '',
			className: dataTableDateColumnClass(),
			render: (r) => <DataTableDateCell value={r.end_date ? formatDbDateToUi(r.end_date) : '∞'} />,
		},
		{ key: 'recipient_email', label: 'Ontvanger', render: (r) => r.recipient_email ?? '-' },
		{
			key: 'last_sent_at',
			label: 'Laatste betaalverzoek',
			sortable: true,
			sortValue: (r) => r.last_sent_at ?? '',
			render: (r) => <PaymentInviteSentIndicator lastSentAt={r.last_sent_at} />,
		},
	];
	if (!inviteSent) return columns;
	columns.push({
		key: 'days_waiting',
		label: 'Dagen wachten',
		sortable: true,
		sortValue: (r) => r.days_waiting,
		className: 'w-32',
		render: (r) => String(r.days_waiting),
	});
	return columns;
}

function SubscriptionStatusIndicator({ status }: { status: string | null }) {
	const indicator = resolveSubscriptionStatusIndicator(status);
	if (!indicator) return <span className="text-muted-foreground">Onbekend</span>;
	return <StatusIndicator tone={indicator.tone} label={indicator.label} />;
}

function buildLifecycleColumns(): DataTableColumn<MandateStatusRow>[] {
	return [
		...buildSharedMandateColumns<MandateStatusRow>(),
		{
			key: 'agreement_active',
			label: 'Overeenkomst',
			sortable: true,
			sortValue: (r) => Number(r.agreement_active),
			render: (r) => <ActiveStatusIndicator active={r.agreement_active} />,
		},
		{
			key: 'subscription_status',
			label: 'Abonnement',
			sortable: true,
			sortValue: (r) => r.subscription_status ?? '',
			render: (r) => <SubscriptionStatusIndicator status={r.subscription_status} />,
		},
	];
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="grid grid-cols-[8rem_1fr] gap-2 text-sm items-center">
			<span className="text-muted-foreground">{label}</span>
			<div className="min-w-0">{value}</div>
		</div>
	);
}

type MandateInviteDialogMode = 'awaiting' | 'reoffer' | 'active';

/** Content-sized shell; scrolls only when the overview exceeds the viewport. */
const MANDATE_AGREEMENT_DIALOG_SHELL_CLASS =
	'flex max-h-[min(90dvh,44rem)] w-full max-w-xl flex-col gap-4 overflow-hidden';

type MandateAgreementLoadState =
	{ status: 'loading' } | { status: 'error' } | { status: 'ready'; result: AgreementLoadResult };

function useMandateAgreementLoad(agreementId: string): MandateAgreementLoadState {
	const [state, setState] = useState<MandateAgreementLoadState>({ status: 'loading' });

	useEffect(() => {
		let cancelled = false;
		setState({ status: 'loading' });
		void loadAgreementDetail(agreementId).then((result) => {
			if (cancelled) return;
			if (!result) {
				setState({ status: 'error' });
				return;
			}
			setState({ status: 'ready', result });
		});
		return () => {
			cancelled = true;
		};
	}, [agreementId]);

	return state;
}

function MandateAgreementOverview({ agreementId }: { agreementId: string }) {
	const state = useMandateAgreementLoad(agreementId);
	if (state.status === 'loading') return <SectionSkeleton />;
	if (state.status === 'error') {
		return <p className="py-4 text-sm text-muted-foreground">Overeenkomst kon niet worden geladen.</p>;
	}
	const { agreement, roomName, agendaFocus } = state.result;
	return (
		<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
			<AgreementOverviewPanel
				agreement={agreement}
				roomName={roomName}
				agendaFocus={agendaFocus}
				isPrivileged={false}
				showSchedule={false}
				onAgreementUpdated={() => undefined}
			/>
		</div>
	);
}

const MANDATE_DIALOG_COPY: Record<MandateInviteDialogMode, { title: string; description: string }> = {
	awaiting: {
		title: 'Wacht op machtiging',
		description: 'Stuur of open een betaalverzoek.',
	},
	reoffer: {
		title: 'Opnieuw abonnement aanbieden',
		description: 'Stuur of open opnieuw een betaalverzoek.',
	},
	active: {
		title: 'Actieve machtiging',
		description: 'Status van deze machtiging.',
	},
};

function MandateDialogModeRows(props: {
	row: AwaitingMandateRow;
	mode: MandateInviteDialogMode;
	subscriptionStatus: string | null;
	agreementActive: boolean | null;
}) {
	if (props.mode === 'awaiting') {
		return (
			<>
				<DetailRow
					label="Betaalverzoek"
					value={<PaymentInviteSentIndicator lastSentAt={props.row.last_sent_at} />}
				/>
				{props.row.last_sent_at ? (
					<DetailRow label="Dagen wachten" value={String(props.row.days_waiting)} />
				) : null}
			</>
		);
	}
	if (props.mode === 'reoffer') {
		return <DetailRow label="Status" value={<StatusIndicator tone="destructive" label="Geannuleerd" />} />;
	}
	return (
		<>
			<DetailRow label="Abonnement" value={<SubscriptionStatusIndicator status={props.subscriptionStatus} />} />
			<DetailRow label="Overeenkomst" value={<ActiveStatusIndicator active={Boolean(props.agreementActive)} />} />
		</>
	);
}

function WaitingMandateDialogPaymentHeader(props: {
	row: AwaitingMandateRow;
	mode: MandateInviteDialogMode;
	subscriptionStatus: string | null;
	agreementActive: boolean | null;
	busy: boolean;
	showPayLink: boolean;
	resolvePayHref: () => Promise<string | null>;
}) {
	return (
		<div className="flex w-full flex-col gap-3 border-t pt-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
			<div className="min-w-0 flex-1 space-y-3">
				<MandateDialogModeRows
					row={props.row}
					mode={props.mode}
					subscriptionStatus={props.subscriptionStatus}
					agreementActive={props.agreementActive}
				/>
			</div>
			{props.showPayLink ? (
				<StripeButton
					className="shrink-0 sm:self-start"
					disabled={props.busy}
					resolveHref={props.resolvePayHref}
				>
					Open betaalscherm
				</StripeButton>
			) : null}
		</div>
	);
}

function WaitingMandateDialogSendRow(props: {
	busy: boolean;
	busyKind: PaymentInviteBusyKind | null;
	recipientEmail: string;
	recipientItems: ReturnType<typeof buildMandateRecipientSuggestions>;
	canResend: boolean;
	onRecipientEmailChange: (value: string) => void;
	onResend: () => void;
}) {
	return (
		<div className="w-full space-y-2">
			<Label htmlFor="mandate-waiting-recipient">E-mail voor betaalverzoek</Label>
			<div className="flex gap-2">
				<Autocomplete
					id="mandate-waiting-recipient"
					className="min-w-0 flex-1"
					value={props.recipientEmail}
					onValueChange={props.onRecipientEmailChange}
					items={props.recipientItems}
					disabled={props.busy}
					placeholder="naam@voorbeeld.nl"
					emptyText=""
					inputProps={{ type: 'email', autoComplete: 'email' }}
				/>
				<SubmitButton
					className="shrink-0"
					loading={props.busy && props.busyKind === 'resend'}
					loadingLabel="Versturen..."
					onClick={props.onResend}
					disabled={!props.canResend}
				>
					Stuur betaalverzoek
				</SubmitButton>
			</div>
		</div>
	);
}

function canSendMandateInvite(hasRow: boolean, allowSend: boolean, busy: boolean, recipientEmail: string): boolean {
	return hasRow && allowSend && !busy && isValidEmail(recipientEmail.trim());
}

type MandateInviteDialogHandlers = {
	busy: boolean;
	busyKind: PaymentInviteBusyKind | null;
	recipientEmail: string;
	onRecipientEmailChange: (value: string) => void;
	onOpenChange: (open: boolean) => void;
	onResend: () => void;
	resolvePayHref: () => Promise<string | null>;
};

function useMandateInviteSelection<T extends { lesson_agreement_id: string }>(
	emailFromRow: (row: T) => string,
	reload: () => void,
): {
	selected: T | null;
	setSelected: (row: T | null) => void;
	handlers: MandateInviteDialogHandlers;
} {
	const [selected, setSelected] = useState<T | null>(null);
	const [recipientEmail, setRecipientEmail] = useState('');
	const { busyId, busyKind, resend, openPayPage } = useResendPaymentInvite(() => {
		setSelected(null);
		reload();
	});

	useEffect(() => {
		setRecipientEmail(selected ? emailFromRow(selected) : '');
	}, [selected, emailFromRow]);

	return {
		selected,
		setSelected,
		handlers: {
			busy: busyId !== null,
			busyKind,
			recipientEmail,
			onRecipientEmailChange: setRecipientEmail,
			onOpenChange: (open) => {
				if (!open) setSelected(null);
			},
			onResend: () => {
				if (!selected) return;
				void resend(selected.lesson_agreement_id, recipientEmail);
			},
			resolvePayHref: async () => {
				if (!selected) return null;
				return openPayPage(selected.lesson_agreement_id);
			},
		},
	};
}

function emailFromAwaitingRow(row: AwaitingMandateRow): string {
	return row.recipient_email ?? '';
}

function emailFromStatusRow(row: MandateStatusRow): string {
	return resolveMandateInviteSeedEmail({
		parentEmail: row.parent_email,
		studentEmail: row.student.email,
	});
}

function recipientItemsFromAwaitingRow(row: AwaitingMandateRow) {
	return buildMandateRecipientSuggestions({
		parentEmail: row.parent_email,
		studentEmail: row.student.email,
	});
}

function WaitingMandateDialogBody(props: {
	row: AwaitingMandateRow;
	mode: MandateInviteDialogMode;
	allowSend: boolean;
	showSend: boolean;
	showPayLink: boolean;
	subscriptionStatus: string | null;
	agreementActive: boolean | null;
	handlers: MandateInviteDialogHandlers;
}) {
	const canResend = canSendMandateInvite(true, props.allowSend, props.handlers.busy, props.handlers.recipientEmail);
	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
			<MandateAgreementOverview agreementId={props.row.lesson_agreement_id} />
			<DialogFooter className="shrink-0 gap-3 sm:flex-col sm:space-x-0">
				<WaitingMandateDialogPaymentHeader
					row={props.row}
					mode={props.mode}
					subscriptionStatus={props.subscriptionStatus}
					agreementActive={props.agreementActive}
					busy={props.handlers.busy}
					showPayLink={props.showPayLink}
					resolvePayHref={props.handlers.resolvePayHref}
				/>
				{props.showSend ? (
					<WaitingMandateDialogSendRow
						busy={props.handlers.busy}
						busyKind={props.handlers.busyKind}
						recipientEmail={props.handlers.recipientEmail}
						recipientItems={recipientItemsFromAwaitingRow(props.row)}
						canResend={canResend}
						onRecipientEmailChange={props.handlers.onRecipientEmailChange}
						onResend={props.handlers.onResend}
					/>
				) : null}
				<Button
					variant="outline"
					className="w-full sm:w-auto sm:self-start"
					disabled={props.handlers.busy}
					onClick={() => props.handlers.onOpenChange(false)}
				>
					Sluiten
				</Button>
			</DialogFooter>
		</div>
	);
}

function WaitingMandateResendDialog(props: {
	row: AwaitingMandateRow | null;
	mode: MandateInviteDialogMode;
	allowSend: boolean;
	showSend: boolean;
	showPayLink: boolean;
	subscriptionStatus: string | null;
	agreementActive: boolean | null;
	handlers: MandateInviteDialogHandlers;
}) {
	const copy = MANDATE_DIALOG_COPY[props.mode];

	return (
		<Dialog open={props.row !== null} onOpenChange={props.handlers.onOpenChange}>
			<DialogContent className={MANDATE_AGREEMENT_DIALOG_SHELL_CLASS}>
				<DialogHeader className="shrink-0">
					<DialogTitle>{copy.title}</DialogTitle>
					<DialogDescription>{copy.description}</DialogDescription>
				</DialogHeader>
				{props.row ? (
					<WaitingMandateDialogBody
						row={props.row}
						mode={props.mode}
						allowSend={props.allowSend}
						showSend={props.showSend}
						showPayLink={props.showPayLink}
						subscriptionStatus={props.subscriptionStatus}
						agreementActive={props.agreementActive}
						handlers={props.handlers}
					/>
				) : null}
			</DialogContent>
		</Dialog>
	);
}

function lifecycleEmptyMessage(lifecycle: 'active' | 'canceled'): string {
	return lifecycle === 'active' ? 'Geen actieve machtigingen.' : 'Geen geannuleerde machtigingen.';
}

function lifecycleInviteDialogConfig(
	lifecycle: 'active' | 'canceled',
	selected: MandateStatusRow | null,
): {
	mode: MandateInviteDialogMode;
	allowSend: boolean;
	showSend: boolean;
	showPayLink: boolean;
} {
	if (lifecycle === 'canceled') {
		return {
			mode: 'reoffer',
			allowSend: Boolean(selected?.agreement_active),
			showSend: true,
			showPayLink: true,
		};
	}
	return { mode: 'active', allowSend: false, showSend: false, showPayLink: false };
}

function MandateAgreementsTable<T extends MandateTablePerson & { lesson_agreement_id: string }>(props: {
	rows: T[];
	columns: DataTableColumn<T>[];
	loading: boolean;
	emptyMessage: string;
	searchQuery: string;
	onSearchChange: (value: string) => void;
	totalCount: number;
	currentPage: number;
	rowsPerPage: number;
	onPageChange: (page: number) => void;
	onRowsPerPageChange: (rowsPerPage: number) => void;
	sortColumn: string | null;
	sortDirection: SortDirection;
	onSortChange: (column: string | null, direction: SortDirection) => void;
	onSelect: (row: T) => void;
}) {
	return (
		<DataTable
			data={props.rows}
			columns={props.columns}
			loading={props.loading}
			searchQuery={props.searchQuery}
			onSearchChange={props.onSearchChange}
			getRowKey={(r) => r.lesson_agreement_id}
			emptyMessage={props.emptyMessage}
			serverPagination={{
				totalCount: props.totalCount,
				currentPage: props.currentPage,
				rowsPerPage: props.rowsPerPage,
				onPageChange: props.onPageChange,
				onRowsPerPageChange: props.onRowsPerPageChange,
			}}
			initialSortColumn={props.sortColumn || undefined}
			initialSortDirection={props.sortDirection || undefined}
			onSortChange={props.onSortChange}
			rowActions={{
				onEdit: props.onSelect,
			}}
		/>
	);
}

type MandatePanelLoadOptions = { silent?: boolean };

function useMandatePaginatedPanel<TRow>(input: {
	tab: MandatesTabId;
	storageKey: string;
	initialSortColumn: string;
	initialSortDirection: 'asc' | 'desc';
	refreshToken: number;
	mapRow: (row: Parameters<typeof mapMandatesPaginatedAwaitingRow>[0]) => TRow;
	errorToast: string;
}) {
	const [rows, setRows] = useState<TRow[]>([]);
	const loadSeqRef = useRef(0);
	const loadRef = useRef<(options?: MandatePanelLoadOptions) => Promise<void>>(async () => undefined);
	const prevRefreshTokenRef = useRef(input.refreshToken);
	const {
		loading,
		setLoading,
		totalCount,
		setTotalCount,
		searchQuery,
		debouncedSearchQuery,
		handleSearchChange,
		currentPage,
		rowsPerPage,
		handlePageChange,
		handleRowsPerPageChange,
		sortColumn,
		sortDirection,
		handleSortChange,
	} = useServerPaginatedListState({
		storageKey: input.storageKey,
		initialSortColumn: input.initialSortColumn,
		initialSortDirection: input.initialSortDirection,
	});

	const load = useCallback(
		async (options?: MandatePanelLoadOptions) => {
			const silent = options?.silent === true;
			await runMandatesPanelLoad({
				loadSeqRef,
				silent,
				setLoading,
				setRows,
				setTotalCount,
				execute: (isCurrent) =>
					executeMandatesPaginatedLoad({
						hasAccess: true,
						tab: input.tab,
						currentPage,
						rowsPerPage,
						search: debouncedSearchQuery,
						sortColumn,
						sortDirection,
						defaultSortDirection: input.initialSortDirection,
						mapRow: input.mapRow,
						isCurrent,
						errorToast: input.errorToast,
						toastOnError: !silent,
					}),
			});
		},
		[
			currentPage,
			debouncedSearchQuery,
			input.errorToast,
			input.initialSortDirection,
			input.mapRow,
			input.tab,
			rowsPerPage,
			setLoading,
			setTotalCount,
			sortColumn,
			sortDirection,
		],
	);
	loadRef.current = load;

	useEffect(() => {
		void load();
	}, [load]);

	useEffect(() => {
		if (input.refreshToken === 0) return;
		if (prevRefreshTokenRef.current === input.refreshToken) return;
		prevRefreshTokenRef.current = input.refreshToken;
		void loadRef.current({ silent: true });
	}, [input.refreshToken]);

	return {
		rows,
		loading,
		totalCount,
		searchQuery,
		handleSearchChange,
		currentPage,
		rowsPerPage,
		handlePageChange,
		handleRowsPerPageChange,
		sortColumn,
		sortDirection,
		handleSortChange,
		load,
	};
}

function MandatesAwaitingPanel({ inviteSent, refreshToken }: { inviteSent: boolean; refreshToken: number }) {
	const tab: MandatesTabId = inviteSent ? 'pending' : 'unsent';
	const columns = useMemo(() => buildPendingColumns(inviteSent), [inviteSent]);
	const panel = useMandatePaginatedPanel({
		tab,
		storageKey: `mandates-${tab}`,
		initialSortColumn: inviteSent ? 'days_waiting' : 'start_date',
		initialSortDirection: 'desc',
		refreshToken,
		mapRow: mapMandatesPaginatedAwaitingRow,
		errorToast: 'Kon machtigingen niet laden',
	});
	const { selected, setSelected, handlers } = useMandateInviteSelection(emailFromAwaitingRow, () => {
		void panel.load();
	});
	const emptyMessage = inviteSent ? 'Geen machtigingen in afwachting.' : 'Geen onverzonden betaalverzoeken.';

	return (
		<>
			<MandateAgreementsTable
				rows={panel.rows}
				columns={columns}
				loading={panel.loading}
				emptyMessage={emptyMessage}
				searchQuery={panel.searchQuery}
				onSearchChange={panel.handleSearchChange}
				totalCount={panel.totalCount}
				currentPage={panel.currentPage}
				rowsPerPage={panel.rowsPerPage}
				onPageChange={panel.handlePageChange}
				onRowsPerPageChange={panel.handleRowsPerPageChange}
				sortColumn={panel.sortColumn}
				sortDirection={panel.sortDirection}
				onSortChange={panel.handleSortChange}
				onSelect={setSelected}
			/>
			<WaitingMandateResendDialog
				row={selected}
				mode="awaiting"
				allowSend={true}
				showSend={true}
				showPayLink={true}
				subscriptionStatus={null}
				agreementActive={null}
				handlers={handlers}
			/>
		</>
	);
}

function inviteTargetFromStatus(selected: MandateStatusRow | null): AwaitingMandateRow | null {
	if (!selected) return null;
	return mandateStatusRowToInviteTarget(selected);
}

function statusFieldsFromSelected(selected: MandateStatusRow | null): {
	subscriptionStatus: string | null;
	agreementActive: boolean | null;
} {
	if (!selected) return { subscriptionStatus: null, agreementActive: null };
	return {
		subscriptionStatus: selected.subscription_status,
		agreementActive: selected.agreement_active,
	};
}

function LifecycleMandateInviteDialog(props: {
	lifecycle: 'active' | 'canceled';
	selected: MandateStatusRow | null;
	handlers: MandateInviteDialogHandlers;
}) {
	const config = lifecycleInviteDialogConfig(props.lifecycle, props.selected);
	const statusFields = statusFieldsFromSelected(props.selected);
	return (
		<WaitingMandateResendDialog
			row={inviteTargetFromStatus(props.selected)}
			mode={config.mode}
			allowSend={config.allowSend}
			showSend={config.showSend}
			showPayLink={config.showPayLink}
			subscriptionStatus={statusFields.subscriptionStatus}
			agreementActive={statusFields.agreementActive}
			handlers={props.handlers}
		/>
	);
}

function MandatesLifecyclePanel({
	lifecycle,
	refreshToken,
}: {
	lifecycle: 'active' | 'canceled';
	refreshToken: number;
}) {
	const columns = useMemo(() => buildLifecycleColumns(), []);
	const mapRow = useCallback(
		(row: Parameters<typeof mapMandatesPaginatedStatusRow>[0]) => mapMandatesPaginatedStatusRow(row, lifecycle),
		[lifecycle],
	);
	const panel = useMandatePaginatedPanel({
		tab: lifecycle,
		storageKey: `mandates-${lifecycle}`,
		initialSortColumn: 'agreement_active',
		initialSortDirection: 'desc',
		refreshToken,
		mapRow,
		errorToast: 'Kon machtigingen niet laden',
	});
	const { selected, setSelected, handlers } = useMandateInviteSelection(emailFromStatusRow, () => {
		void panel.load();
	});

	return (
		<>
			<MandateAgreementsTable
				rows={panel.rows}
				columns={columns}
				loading={panel.loading}
				emptyMessage={lifecycleEmptyMessage(lifecycle)}
				searchQuery={panel.searchQuery}
				onSearchChange={panel.handleSearchChange}
				totalCount={panel.totalCount}
				currentPage={panel.currentPage}
				rowsPerPage={panel.rowsPerPage}
				onPageChange={panel.handlePageChange}
				onRowsPerPageChange={panel.handleRowsPerPageChange}
				sortColumn={panel.sortColumn}
				sortDirection={panel.sortDirection}
				onSortChange={panel.handleSortChange}
				onSelect={setSelected}
			/>
			<LifecycleMandateInviteDialog lifecycle={lifecycle} selected={selected} handlers={handlers} />
		</>
	);
}

export default function Mandates() {
	const { isPrivileged, isLoading, isSiteAdmin } = useAuth();
	const { tab: tabParam } = useParams<{ tab?: string }>();
	const navigate = useNavigate();
	const access = resolveMandatesAccess(isLoading, isPrivileged, resolveMandatesTabRedirect(tabParam));
	const activeTab = parseMandatesTab(tabParam);
	const [tabCounts, setTabCounts] = useState<MandatesTabCounts | null>(null);
	const [refreshKey, setRefreshKey] = useState(0);
	const [reconciling, setReconciling] = useState(false);

	const bumpRefresh = useCallback(() => {
		setRefreshKey((key) => key + 1);
	}, []);

	const loadTabCounts = useCallback(async () => {
		if (access.kind !== 'ok') return;
		try {
			const next = await fetchMandatesTabCounts();
			setTabCounts((previous) => keepIfUnchanged(previous, next));
		} catch {
			setTabCounts((previous) => keepIfUnchanged(previous, null));
		}
	}, [access.kind]);

	useEffect(() => {
		if (refreshKey < 0) return;
		void loadTabCounts();
	}, [loadTabCounts, refreshKey]);

	useEffect(() => {
		if (access.kind !== 'ok') return;

		const onVisibilityOrFocus = () => {
			if (!document.hidden) bumpRefresh();
		};

		window.addEventListener('focus', onVisibilityOrFocus);
		document.addEventListener('visibilitychange', onVisibilityOrFocus);
		const pollId = window.setInterval(() => {
			if (!document.hidden) bumpRefresh();
		}, MANDATES_VISIBLE_POLL_MS);

		return () => {
			window.removeEventListener('focus', onVisibilityOrFocus);
			document.removeEventListener('visibilitychange', onVisibilityOrFocus);
			window.clearInterval(pollId);
		};
	}, [access.kind, bumpRefresh]);

	if (access.kind === 'auth-loading') return <PageSkeleton variant="header-and-tabs" />;
	if (access.kind === 'forbidden') return <Navigate to="/" replace />;
	if (access.kind === 'redirect') return <Navigate to={access.to} replace />;

	const onTabChange = (tab: MandatesTabId) => {
		navigate(resolveMandatesTabRoute(tab));
	};

	const onReconcile = async () => {
		setReconciling(true);
		try {
			const { data, error } = await supabase.functions.invoke('reconcile-stripe-mandates', { body: {} });
			if (error) {
				toast.error(await getInvokeErrorMessage(error, { isSiteAdmin }));
				return;
			}
			const summary = parseMandatesReconcileSummary(data);
			if (!summary) {
				toast.error('Kon het sync-resultaat niet lezen');
				return;
			}
			if (summary.error) {
				toast.error(summary.error);
				return;
			}
			toast.success(formatMandatesReconcileToast(summary));
			bumpRefresh();
		} finally {
			setReconciling(false);
		}
	};

	return (
		<div className="space-y-6">
			<PageHeader title={NAV_LABELS.mandates} subtitle={NAV_DESCRIPTIONS.mandates} />
			<PageTabs
				value={activeTab}
				onValueChange={onTabChange}
				isTabId={isMandatesTabId}
				items={buildMandatesTabItems(tabCounts)}
				actions={
					<StripeButton disabled={reconciling} onClick={() => void onReconcile()}>
						Synchroniseer met Stripe
					</StripeButton>
				}
			>
				<PageTabsContent value="active" className="space-y-4">
					<MandatesLifecyclePanel lifecycle="active" refreshToken={refreshKey} />
				</PageTabsContent>
				<PageTabsContent value="canceled" className="space-y-4">
					<MandatesLifecyclePanel lifecycle="canceled" refreshToken={refreshKey} />
				</PageTabsContent>
				<PageTabsContent value="pending" className="space-y-4">
					<MandatesAwaitingPanel inviteSent={true} refreshToken={refreshKey} />
				</PageTabsContent>
				<PageTabsContent value="unsent" className="space-y-4">
					<MandatesAwaitingPanel inviteSent={false} refreshToken={refreshKey} />
				</PageTabsContent>
			</PageTabs>
		</div>
	);
}
