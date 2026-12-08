import { useCallback, useEffect, useMemo, useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import {
	cancelSignupTrial,
	deleteSignupRequest,
	markSignupTrialGiven,
	processSignupRequest,
	rejectSignupRequest,
	resolveSelectedSignupRequestAfterRows,
	unmarkSignupTrialGiven,
} from '@/lib/signup-requests/signupRequestsPageControllerHelpers';
import {
	enrichSignupRequestRows,
	mapSignupRequestBaseRow,
	type SignupRequestRowBase,
} from '@/lib/signup-requests/signupRequestsPageHelpers';
import {
	canLoadSignupRequestsPage,
	filterSignupRowsForView,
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

function shouldConsumeSignupDeepLink(
	requestId: string | null,
	trialId: string | null,
	loading: boolean,
	rowCount: number,
): boolean {
	if (requestId == null && trialId == null) return false;
	return !loading && rowCount > 0;
}

function findSignupRowByDeepLink(
	rows: SignupRequestRowBase[],
	requestId: string | null,
	trialId: string | null,
): SignupRequestRowBase | undefined {
	if (requestId != null) {
		const byRequest = rows.find((row) => row.id === requestId);
		if (byRequest) return byRequest;
	}
	if (trialId == null) return undefined;
	return rows.find((row) => row.trial_id === trialId);
}

async function loadEnrichedSignupRequestRows(): Promise<SignupRequestRowBase[] | null> {
	const { data, error } = await supabase
		.from('lesson_signup_requests')
		.select('*, lesson_types(id, name, icon, color, is_group_lesson), lesson_groups(id, name)')
		.order('created_at', { ascending: false });
	if (error) {
		toast.error('Fout bij laden aanmeldingen');
		return null;
	}
	return enrichSignupRequestRows((data ?? []).map(mapSignupRequestBaseRow));
}

function useSignupRequestDeepLinkSelection(
	viewRows: SignupRequestRowBase[],
	loading: boolean,
	setSelected: (row: SignupRequestRowBase | null) => void,
	view: SignupRequestsView,
	setDetailTab: (tab: SignupRequestDialogTab) => void,
) {
	const [searchParams, setSearchParams] = useSearchParams();

	useEffect(() => {
		const requestId = searchParams.get('request');
		const trialId = searchParams.get('trial');
		if (!shouldConsumeSignupDeepLink(requestId, trialId, loading, viewRows.length)) return;

		const match = findSignupRowByDeepLink(viewRows, requestId, trialId);
		if (match) {
			setDetailTab(resolveSignupRequestDialogInitialTab(view));
			setSelected(match);
		}

		const next = new URLSearchParams(searchParams);
		next.delete('request');
		next.delete('trial');
		setSearchParams(next, { replace: true });
	}, [loading, searchParams, setDetailTab, setSearchParams, setSelected, view, viewRows]);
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
	const [loading, setLoading] = useState(true);
	const [selected, setSelected] = useState<SignupRequestRowBase | null>(null);
	const [trialFor, setTrialFor] = useState<SignupRequestRowBase | null>(null);
	const [openLooseSchedule, setOpenLooseSchedule] = useState(false);

	const returnTo = params.view === 'trials' ? '/trial-lessons' : '/signup-requests';

	const applySignupRequestRows = useCallback((nextRows: SignupRequestRowBase[]) => {
		setRows(nextRows);
		setSelected((prev) => resolveSelectedSignupRequestAfterRows(prev, nextRows));
	}, []);

	const canLoad = canLoadSignupRequestsPage(params.isPrivileged, params.isTeacher, params.view);

	const loadSignupRequests = useCallback(() => {
		if (!canLoad) return;
		setLoading(true);
		void loadEnrichedSignupRequestRows().then((nextRows) => {
			if (nextRows) applySignupRequestRows(nextRows);
			setLoading(false);
		});
	}, [applySignupRequestRows, canLoad]);

	/** Soft refresh after embedded agenda edits: keep dialog open, no table skeleton. */
	const refreshSignupRequestsQuietly = useCallback(() => {
		if (!canLoad) return;
		void loadEnrichedSignupRequestRows().then((nextRows) => {
			if (nextRows) applySignupRequestRows(nextRows);
		});
	}, [applySignupRequestRows, canLoad]);

	useEffect(() => {
		loadSignupRequests();
	}, [loadSignupRequests]);

	const viewRows = useMemo(() => filterSignupRowsForView(rows, params.view), [rows, params.view]);
	const columns = useMemo(
		() => buildSignupRequestColumns(params.view, { showTrialTeacher: params.isPrivileged }),
		[params.view, params.isPrivileged],
	);
	useSignupRequestDeepLinkSelection(viewRows, loading, setSelected, params.view, params.setDetailTab);

	const selectedActions = useSignupRequestSelectedActions(
		selected,
		setSelected,
		loadSignupRequests,
		refreshSignupRequestsQuietly,
		params.navigate,
		returnTo,
	);

	return {
		view: params.view,
		rows: viewRows,
		loading,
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
		loadSignupRequests,
		refreshSignupRequestsQuietly,
		columns,
		returnTo,
	};
}
