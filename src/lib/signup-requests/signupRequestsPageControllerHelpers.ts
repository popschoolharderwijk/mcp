import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import type { SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import {
	buildAgreementWizardUrl,
	loadEnrichedSignupRequestById,
	loadEnrichedSignupRequestByTrialId,
	loadEnrichedSignupRequestsPage,
	type SignupRequestRowBase,
	shouldSkipAgreementWizard,
} from '@/lib/signup-requests/signupRequestsPageHelpers';
import { applyPaginatedLoadOutcome, type PaginatedLoadOutcome } from '@/lib/supabase/paginatedRpcHelpers';

async function resolveCurrentUserId(): Promise<string | null> {
	const { data } = await supabase.auth.getUser();
	return data.user?.id ?? null;
}

/** Prefer the row from the current page; otherwise keep previous (may be off-page). */
export function resolveSelectedSignupRequestAfterRows<T extends { id: string }>(
	prev: T | null,
	nextRows: readonly T[],
): T | null {
	if (!prev) return null;
	return nextRows.find((row) => row.id === prev.id) ?? prev;
}

function selectedSignupRequestNeedsOffPageRefresh<T extends { id: string }>(
	selected: T | null,
	pageRows: readonly T[],
): boolean {
	if (!selected) return false;
	return !pageRows.some((row) => row.id === selected.id);
}

export function syncSignupRequestSelectionAfterPageLoad(
	prev: SignupRequestRowBase | null,
	nextRows: SignupRequestRowBase[],
	setSelected: (
		value: SignupRequestRowBase | null | ((current: SignupRequestRowBase | null) => SignupRequestRowBase | null),
	) => void,
): void {
	const resolved = resolveSelectedSignupRequestAfterRows(prev, nextRows);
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
}

export async function loadSignupRequestForDeepLink(
	requestId: string | null,
	trialId: string | null,
): Promise<SignupRequestRowBase | null> {
	if (requestId != null) return loadEnrichedSignupRequestById(requestId);
	if (trialId != null) return loadEnrichedSignupRequestByTrialId(trialId);
	return null;
}

type SignupPageLoadSetters = {
	setRows: (rows: SignupRequestRowBase[]) => void;
	setTotalCount: (count: number) => void;
	setLoading: (loading: boolean) => void;
	onRowsApplied: (rows: SignupRequestRowBase[]) => void;
};

export function applySignupRequestsPageLoadResult(
	outcome: PaginatedLoadOutcome<SignupRequestRowBase>,
	seq: number,
	currentSeq: number,
	quiet: boolean,
	setters: SignupPageLoadSetters,
): void {
	if (seq !== currentSeq) return;
	if (outcome.kind === 'error') {
		if (!quiet) setters.setLoading(false);
		return;
	}
	if (outcome.kind === 'skipped') {
		return;
	}
	applyPaginatedLoadOutcome(outcome, setters.setRows, setters.setTotalCount);
	setters.onRowsApplied(outcome.rows);
	if (!quiet) setters.setLoading(false);
}

export function beginSignupRequestsPageLoad(input: {
	canLoad: boolean;
	quiet: boolean;
	bumpSeq: () => number;
	getSeq: () => number;
	page: {
		limit: number;
		offset: number;
		search: string;
		status: string | null;
		view: SignupRequestsView;
		sortColumn: string | null;
		sortDirection: 'asc' | 'desc' | null;
	};
	setters: SignupPageLoadSetters;
}): void {
	if (!input.canLoad) return;
	const seq = input.bumpSeq();
	if (!input.quiet) input.setters.setLoading(true);
	void loadEnrichedSignupRequestsPage(input.page, {
		isCurrent: () => seq === input.getSeq(),
	}).then((outcome) => {
		applySignupRequestsPageLoadResult(outcome, seq, input.getSeq(), input.quiet, input.setters);
	});
}

interface ApproveSignupInvokeResult {
	student_user_id?: string;
	created_agreement_id?: string | null;
	error?: string;
}

async function resolveApproveSignupError(
	invokeError: { message?: string } | null,
	data: ApproveSignupInvokeResult | null | undefined,
): Promise<string | null> {
	if (invokeError) {
		return getInvokeErrorMessage(invokeError, { fallback: invokeError.message ?? 'Fout bij verwerken' });
	}
	if (data?.error) {
		return data.error;
	}
	return null;
}

interface ProcessSignupRequestParams {
	row: SignupRequestRowBase;
	navigate: NavigateFunction;
	reload: () => void;
	returnTo?: '/signup-requests' | '/trial-lessons';
}

export async function processSignupRequest(params: ProcessSignupRequestParams): Promise<void> {
	const { data, error } = await supabase.functions.invoke('approve-signup-request', {
		body: { request_id: params.row.id },
	});

	const approveError = await resolveApproveSignupError(error, data as ApproveSignupInvokeResult | null);
	if (approveError) {
		toast.error(approveError);
		return;
	}

	const approveResult = data as ApproveSignupInvokeResult | null;
	if (shouldSkipAgreementWizard(approveResult?.created_agreement_id)) {
		toast.success('Aanmelding verwerkt');
		params.reload();
		return;
	}

	const studentUserId = approveResult?.student_user_id;
	if (!studentUserId) {
		toast.error('Fout bij verwerken');
		return;
	}

	params.navigate(
		buildAgreementWizardUrl({
			requestId: params.row.id,
			studentUserId,
			lessonTypeId: params.row.lesson_type_id,
			lessonFormId: params.row.lesson_form_id,
			lessonFormOptionId: params.row.lesson_form_option_id,
			scheduledClassId: params.row.scheduled_class_id,
			returnTo: params.returnTo,
		}),
	);
}

export async function deleteSignupRequest(row: SignupRequestRowBase): Promise<void> {
	const { error } = await supabase.from('lesson_signup_requests').delete().eq('id', row.id);
	if (error) {
		toast.error('Kon aanmelding niet verwijderen');
		throw error;
	}
	toast.success('Aanmelding verwijderd');
}

export async function rejectSignupRequest(row: SignupRequestRowBase): Promise<void> {
	// Given trials cannot be cancelled; reject the signup without touching cancelled_at.
	if (row.trial_id != null && row.trial_cancelled_at == null && row.trial_given_at == null) {
		const { error: cancelError } = await supabase
			.from('trial_lessons')
			.update({ cancelled_at: new Date().toISOString() })
			.eq('id', row.trial_id);
		if (cancelError) {
			toast.error('Kon gekoppelde proefles niet annuleren');
			throw cancelError;
		}
	}

	const processedBy = await resolveCurrentUserId();
	const { error } = await supabase
		.from('lesson_signup_requests')
		.update({
			status: 'rejected',
			processed_at: new Date().toISOString(),
			processed_by: processedBy,
		})
		.eq('id', row.id);
	if (error) {
		toast.error('Kon aanmelding niet afwijzen');
		throw error;
	}
	toast.success('Aanmelding afgewezen');
}

export async function cancelSignupTrial(row: SignupRequestRowBase): Promise<void> {
	if (!row.trial_id) {
		toast.error('Geen actieve proefles gevonden');
		return;
	}
	const { error } = await supabase
		.from('trial_lessons')
		.update({ cancelled_at: new Date().toISOString() })
		.eq('id', row.trial_id);
	if (error) {
		toast.error('Kon proefles niet annuleren');
		throw error;
	}
	toast.success('Proefles geannuleerd');
}

export async function markSignupTrialGiven(row: SignupRequestRowBase): Promise<void> {
	if (!row.trial_id) {
		toast.error('Geen actieve proefles gevonden');
		return;
	}
	const { error } = await supabase
		.from('trial_lessons')
		.update({ given_at: new Date().toISOString() })
		.eq('id', row.trial_id);
	if (error) {
		toast.error('Kon proefles niet markeren als gegeven');
		throw error;
	}
	toast.success('Proefles gemarkeerd als gegeven');
}

export async function unmarkSignupTrialGiven(row: SignupRequestRowBase): Promise<void> {
	if (!row.trial_id) {
		toast.error('Geen actieve proefles gevonden');
		return;
	}
	const { error } = await supabase.from('trial_lessons').update({ given_at: null }).eq('id', row.trial_id);
	if (error) {
		toast.error('Kon proefles niet herstellen');
		throw error;
	}
	toast.success('Proefles niet meer als gegeven gemarkeerd');
}
