import { supabase } from '@/integrations/supabase/client';
import type { AwaitingMandateRow, MandateStatusRow } from '@/lib/subscriptions/awaitingMandateHelpers';
import { keepIfUnchanged, type MandatesTabCounts, type MandatesTabId } from '@/lib/subscriptions/mandatesTabsHelpers';
import { executePaginatedRpcLoad } from '@/lib/supabase/paginatedRpc';
import {
	applyPaginatedLoadOutcome,
	buildBasePaginatedRpcParams,
	type PaginatedLoadOutcome,
} from '@/lib/supabase/paginatedRpcHelpers';

type MandatesPaginatedRawRow = {
	lesson_agreement_id: string;
	student_user_id: string;
	student: AwaitingMandateRow['student'];
	parent_email: string | null;
	lesson_type_name: string;
	start_date: string;
	end_date: string | null;
	created_at: string;
	last_sent_at: string | null;
	recipient_email: string | null;
	days_waiting: number;
	agreement_active: boolean;
	subscription_status: string | null;
	lifecycle_status: 'active' | 'canceled' | null;
};

export function mapMandatesPaginatedAwaitingRow(row: MandatesPaginatedRawRow): AwaitingMandateRow {
	return {
		lesson_agreement_id: row.lesson_agreement_id,
		student_user_id: row.student_user_id,
		student: row.student,
		parent_email: row.parent_email,
		recipient_email: row.recipient_email,
		lesson_type_name: row.lesson_type_name,
		start_date: row.start_date,
		end_date: row.end_date,
		created_at: row.created_at,
		last_sent_at: row.last_sent_at,
		days_waiting: row.days_waiting,
	};
}

export function mapMandatesPaginatedStatusRow(
	row: MandatesPaginatedRawRow,
	lifecycle: 'active' | 'canceled',
): MandateStatusRow {
	return {
		lesson_agreement_id: row.lesson_agreement_id,
		student_user_id: row.student_user_id,
		student: row.student,
		parent_email: row.parent_email,
		lesson_type_name: row.lesson_type_name,
		start_date: row.start_date,
		agreement_active: row.agreement_active,
		subscription_status: row.subscription_status,
		lifecycle_status: lifecycle,
	};
}

export function buildMandatesPaginatedRpcParams(input: {
	tab: MandatesTabId;
	currentPage: number;
	rowsPerPage: number;
	search: string;
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	defaultSortDirection?: 'asc' | 'desc';
}) {
	return {
		...buildBasePaginatedRpcParams({
			currentPage: input.currentPage,
			rowsPerPage: input.rowsPerPage,
			search: input.search,
			sortColumn: input.sortColumn,
			sortDirection: input.sortDirection,
			defaultSortDirection: input.defaultSortDirection ?? 'desc',
		}),
		p_tab: input.tab,
	};
}

function invokeMandatesPaginated(params: ReturnType<typeof buildMandatesPaginatedRpcParams>) {
	return supabase.rpc('get_mandates_paginated', params);
}

/** Counts for Mandates tab labels (`Label (n)`). Privileged-only RPC (zeros otherwise). */
export async function fetchMandatesTabCounts(): Promise<MandatesTabCounts> {
	const { data, error } = await supabase.rpc('get_mandates_tab_counts');
	if (error) throw new Error(error.message);
	return data as MandatesTabCounts;
}

export async function executeMandatesPaginatedLoad<TRow>(input: {
	hasAccess: boolean;
	tab: MandatesTabId;
	currentPage: number;
	rowsPerPage: number;
	search: string;
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	defaultSortDirection?: 'asc' | 'desc';
	mapRow: (row: MandatesPaginatedRawRow) => TRow;
	isCurrent: () => boolean;
	errorToast: string;
	toastOnError?: boolean;
}): Promise<PaginatedLoadOutcome<TRow>> {
	const params = buildMandatesPaginatedRpcParams({
		tab: input.tab,
		currentPage: input.currentPage,
		rowsPerPage: input.rowsPerPage,
		search: input.search,
		sortColumn: input.sortColumn,
		sortDirection: input.sortDirection,
		defaultSortDirection: input.defaultSortDirection,
	});
	return executePaginatedRpcLoad({
		hasAccess: input.hasAccess,
		errorToast: input.errorToast,
		toastOnError: input.toastOnError,
		logLabel: `mandates:${input.tab}`,
		invoke: () => invokeMandatesPaginated(params),
		mapRow: input.mapRow,
		isCurrent: input.isCurrent,
	});
}

export async function runMandatesPanelLoad<TRow>(input: {
	loadSeqRef: { current: number };
	silent: boolean;
	setLoading: (loading: boolean) => void;
	setRows: (update: TRow[] | ((previous: TRow[]) => TRow[])) => void;
	setTotalCount: (update: number | ((previous: number) => number)) => void;
	execute: (isCurrent: () => boolean) => Promise<PaginatedLoadOutcome<TRow>>;
}): Promise<void> {
	const seq = ++input.loadSeqRef.current;
	if (!input.silent) {
		input.setLoading(true);
	}
	const outcome = await input.execute(() => input.loadSeqRef.current === seq);
	if (input.loadSeqRef.current !== seq) return;

	if (input.silent) {
		if (outcome.kind === 'success') {
			input.setRows((previous) => keepIfUnchanged(previous, outcome.rows));
			input.setTotalCount((previous) => keepIfUnchanged(previous, outcome.totalCount));
		}
		if (outcome.kind !== 'skipped') {
			input.setLoading(false);
		}
		return;
	}

	if (
		applyPaginatedLoadOutcome(
			outcome,
			(rows) => {
				input.setRows(rows);
			},
			(count) => {
				input.setTotalCount(count);
			},
		)
	) {
		input.setLoading(false);
	}
}
