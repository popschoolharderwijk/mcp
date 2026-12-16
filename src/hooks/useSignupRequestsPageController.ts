import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { useSearchParams } from 'react-router-dom';
import { useServerPaginatedListState } from '@/hooks/useServerPaginatedListState';
import type { SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import {
	beginSignupRequestsPageLoad,
	cancelSignupTrial,
	deleteSignupRequest,
	loadSignupRequestForDeepLink,
	markSignupTrialGiven,
	processSignupRequest,
	rejectSignupRequest,
	resolveSelectedSignupRequestAfterRows,
	selectedSignupRequestNeedsOffPageRefresh,
	unmarkSignupTrialGiven,
} from '@/lib/signup-requests/signupRequestsPageControllerHelpers';
import {
	loadEnrichedSignupRequestById,
	resolveSignupRequestsStatusFilterParam,
	type SignupRequestRowBase,
} from '@/lib/signup-requests/signupRequestsPageHelpers';
import {
	canLoadSignupRequestsPage,
	resolveSignupRequestDialogInitialTab,
} from '@/lib/signup-requests/signupRequestsPageShellHelpers';
import { buildSignupRequestColumns } from '@/lib/signup-requests/signupRequestsTableColumns';

type SignupRequestDialogTab = ReturnType<typeof resolveSignupRequestDialogInitialTab>;

interface UseSignupRequestsPageControllerParams {
	view: SignupRequestsView;
	isPrivileged: boolean;
	isTeacher: boolean;
	navigate: NavigateFunction;
	setDetailTab: (tab: SignupRequestDialogTab) => void;
}

function resolveSignupRequestsStorageKey(view: SignupRequestsView): string {
	return view === 'trials' ? 'trial-lessons' : 'signup-requests';
}

function resolveSignupRequestsInitialSortColumn(view: SignupRequestsView): 'trial_scheduled_date' | 'created_at' {
	return view === 'trials' ? 'trial_scheduled_date' : 'created_at';
}

function shouldConsumeSignupDeepLink(requestId: string | null, trialId: string | null, loading: boolean): boolean {
	if (requestId == null && trialId == null) return false;
	return !loading;
}

function useSignupRequestDeepLinkSelection(
	loading: boolean,
	setSelected: (row: SignupRequestRowBase | null) => void,
	view: SignupRequestsView,
	setDetailTab: (tab: SignupRequestDialogTab) => void,
) {
	const [searchParams, setSearchParams] = useSearchParams();

	useEffect(() => {
		const requestId = searchParams.get('request');
		const trialId = searchParams.get('trial');
		if (!shouldConsumeSignupDeepLink(requestId, trialId, loading)) return;

		let cancelled = false;
		void loadSignupRequestForDeepLink(requestId, trialId).then((row) => {
			if (cancelled) return;
			const next = new URLSearchParams(searchParams);
			next.delete('request');
			next.delete('trial');
			setSearchParams(next, { replace: true });
			if (!row) return;
			setDetailTab(resolveSignupRequestDialogInitialTab(view));
			setSelected(row);
		});

		return () => {
			cancelled = true;
		};
	}, [loading, searchParams, setDetailTab, setSearchParams, setSelected, view]);
}

function useSignupRequestSelectedActions(
	selected: SignupRequestRowBase | null,
	setSelected: (row: SignupRequestRowBase | null) => void,
	loadSignupRequests: () => void,
	refreshSignupRequestsQuietly: () => void,
	navigate: NavigateFunction,
	returnTo: '/signup-requests' | '/trial-lessons',
) {
	const [busyId, setBusyId] = useState<string | null>(null);

	const runBusySelected = useCallback(
		async (action: (row: SignupRequestRowBase) => Promise<void>, mode: 'close' | 'keep' = 'close') => {
			if (!selected) return;
			setBusyId(selected.id);
			try {
				await action(selected);
				if (mode === 'keep') {
					refreshSignupRequestsQuietly();
					return;
				}
				setSelected(null);
				loadSignupRequests();
			} finally {
				setBusyId(null);
			}
		},
		[loadSignupRequests, refreshSignupRequestsQuietly, selected, setSelected],
	);

	const processSelected = useCallback(async () => {
		if (!selected) return;
		setBusyId(selected.id);
		try {
			await processSignupRequest({
				row: selected,
				navigate,
				reload: loadSignupRequests,
				returnTo,
			});
			setSelected(null);
		} finally {
			setBusyId(null);
		}
	}, [loadSignupRequests, navigate, returnTo, selected, setSelected]);

	const deleteSelected = useCallback(() => runBusySelected(deleteSignupRequest), [runBusySelected]);
	const rejectSelected = useCallback(() => runBusySelected(rejectSignupRequest), [runBusySelected]);
	const cancelTrialSelected = useCallback(() => runBusySelected(cancelSignupTrial, 'keep'), [runBusySelected]);
	const markGivenSelected = useCallback(() => runBusySelected(markSignupTrialGiven, 'keep'), [runBusySelected]);
	const unmarkGivenSelected = useCallback(() => runBusySelected(unmarkSignupTrialGiven, 'keep'), [runBusySelected]);

	return {
		busyId,
		processSelected,
		deleteSelected,
		rejectSelected,
		cancelTrialSelected,
		markGivenSelected,
		unmarkGivenSelected,
	};
}

export function useSignupRequestsPageController(params: UseSignupRequestsPageControllerParams) {
	const [rows, setRows] = useState<SignupRequestRowBase[]>([]);
	const [selected, setSelected] = useState<SignupRequestRowBase | null>(null);
	const [trialFor, setTrialFor] = useState<SignupRequestRowBase | null>(null);
	const [openLooseSchedule, setOpenLooseSchedule] = useState(false);
	const loadSeqRef = useRef(0);
	const selectedRef = useRef(selected);
	selectedRef.current = selected;

	const returnTo = params.view === 'trials' ? '/trial-lessons' : '/signup-requests';
	const pagination = useServerPaginatedListState({
		storageKey: resolveSignupRequestsStorageKey(params.view),
		initialSortColumn: resolveSignupRequestsInitialSortColumn(params.view),
		initialSortDirection: 'desc',
		initialFilters: { status: undefined },
	});

	const statusFilter = resolveSignupRequestsStatusFilterParam(pagination.filters.status);
	const canLoad = canLoadSignupRequestsPage(params.isPrivileged, params.isTeacher, params.view);

	const syncSelectedAfterPageLoad = useCallback((nextRows: SignupRequestRowBase[]) => {
		const resolved = resolveSelectedSignupRequestAfterRows(selectedRef.current, nextRows);
		setSelected(resolved);
		if (!selectedSignupRequestNeedsOffPageRefresh(resolved, nextRows)) return;
		const selectedId = resolved?.id;
		if (!selectedId) return;
		void loadEnrichedSignupRequestById(selectedId).then((fresh) => {
			setSelected((current) => {
				if (!current || current.id !== selectedId) return current;
				return fresh;
			});
		});
	}, []);

	const loadSignupRequests = useCallback(
		(options?: { quiet?: boolean }) => {
			beginSignupRequestsPageLoad({
				canLoad,
				quiet: Boolean(options?.quiet),
				bumpSeq: () => ++loadSeqRef.current,
				getSeq: () => loadSeqRef.current,
				page: {
					limit: pagination.rowsPerPage,
					offset: (pagination.currentPage - 1) * pagination.rowsPerPage,
					search: pagination.debouncedSearchQuery,
					status: statusFilter,
					view: params.view,
					sortColumn: pagination.sortColumn,
					sortDirection: pagination.sortDirection,
				},
				setters: {
					setRows,
					setTotalCount: pagination.setTotalCount,
					setLoading: pagination.setLoading,
					onRowsApplied: syncSelectedAfterPageLoad,
				},
			});
		},
		[
			canLoad,
			pagination.currentPage,
			pagination.debouncedSearchQuery,
			pagination.rowsPerPage,
			pagination.setLoading,
			pagination.setTotalCount,
			pagination.sortColumn,
			pagination.sortDirection,
			params.view,
			statusFilter,
			syncSelectedAfterPageLoad,
		],
	);

	const reloadSignupRequests = useCallback(() => {
		loadSignupRequests();
	}, [loadSignupRequests]);

	const refreshSignupRequestsQuietly = useCallback(() => {
		loadSignupRequests({ quiet: true });
	}, [loadSignupRequests]);

	useEffect(() => {
		loadSignupRequests();
	}, [loadSignupRequests]);

	const columns = useMemo(
		() => buildSignupRequestColumns(params.view, { showTrialTeacher: params.isPrivileged }),
		[params.view, params.isPrivileged],
	);
	useSignupRequestDeepLinkSelection(pagination.loading, setSelected, params.view, params.setDetailTab);

	const selectedActions = useSignupRequestSelectedActions(
		selected,
		setSelected,
		reloadSignupRequests,
		refreshSignupRequestsQuietly,
		params.navigate,
		returnTo,
	);

	const setStatusFilter = useCallback(
		(value: string | null) => {
			pagination.setFilters((prev) => ({ ...prev, status: value }));
		},
		[pagination.setFilters],
	);

	return {
		view: params.view,
		rows,
		loading: pagination.loading,
		busyId: selectedActions.busyId,
		selected,
		setSelected,
		processSelected: selectedActions.processSelected,
		deleteSelected: selectedActions.deleteSelected,
		rejectSelected: selectedActions.rejectSelected,
		cancelTrialSelected: selectedActions.cancelTrialSelected,
		markGivenSelected: selectedActions.markGivenSelected,
		unmarkGivenSelected: selectedActions.unmarkGivenSelected,
		trialFor,
		setTrialFor,
		openLooseSchedule,
		setOpenLooseSchedule,
		loadSignupRequests: reloadSignupRequests,
		refreshSignupRequestsQuietly,
		columns,
		returnTo,
		statusFilter,
		setStatusFilter,
		searchQuery: pagination.searchQuery,
		handleSearchChange: pagination.handleSearchChange,
		totalCount: pagination.totalCount,
		currentPage: pagination.currentPage,
		rowsPerPage: pagination.rowsPerPage,
		handlePageChange: pagination.handlePageChange,
		handleRowsPerPageChange: pagination.handleRowsPerPageChange,
		sortColumn: pagination.sortColumn,
		sortDirection: pagination.sortDirection,
		handleSortChange: pagination.handleSortChange,
	};
}
