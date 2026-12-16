import type { PaginatedRpcResponse } from '@/types/pagination';

export type PaginatedLoadOutcome<TRow> =
	{ kind: 'skipped' } | { kind: 'error' } | { kind: 'success'; rows: TRow[]; totalCount: number };

export function buildBasePaginatedRpcParams(input: {
	currentPage?: number;
	offset?: number;
	rowsPerPage?: number;
	limit?: number;
	search?: string | null;
	sortColumn?: string | null;
	sortDirection?: 'asc' | 'desc' | string | null;
	defaultSortDirection?: 'asc' | 'desc';
}) {
	const limit = input.limit ?? input.rowsPerPage ?? 0;
	const offset =
		input.offset ??
		(input.currentPage != null && input.rowsPerPage != null ? (input.currentPage - 1) * input.rowsPerPage : 0);
	const search = input.search?.trim() ? input.search : undefined;
	const defaultSortDirection = input.defaultSortDirection ?? 'asc';

	return {
		p_limit: limit,
		p_offset: offset,
		p_search: search,
		p_sort_column: input.sortColumn ?? undefined,
		p_sort_direction: input.sortDirection || defaultSortDirection,
	};
}

export function mapPaginatedRpcResponse<TRaw, TRow>(
	raw: PaginatedRpcResponse<TRaw> | null | undefined,
	mapRow: (row: TRaw) => TRow,
): { rows: TRow[]; totalCount: number } {
	return {
		rows: (raw?.data ?? []).map(mapRow),
		totalCount: raw?.total_count ?? 0,
	};
}

export function applyPaginatedLoadOutcome<TRow>(
	outcome: PaginatedLoadOutcome<TRow>,
	setRows: (rows: TRow[]) => void,
	setTotalCount: (count: number) => void,
): boolean {
	if (outcome.kind === 'success') {
		setRows(outcome.rows);
		setTotalCount(outcome.totalCount);
	}
	return outcome.kind !== 'skipped';
}

export async function runGuardedPaginatedPageLoad<TRow>(input: {
	loadSeqRef: { current: number };
	setLoading: (loading: boolean) => void;
	setRows: (rows: TRow[]) => void;
	setTotalCount: (count: number) => void;
	execute: (isCurrent: () => boolean) => Promise<PaginatedLoadOutcome<TRow>>;
}): Promise<void> {
	const seq = ++input.loadSeqRef.current;
	input.setLoading(true);
	const outcome = await input.execute(() => input.loadSeqRef.current === seq);
	if (input.loadSeqRef.current !== seq) return;
	if (applyPaginatedLoadOutcome(outcome, input.setRows, input.setTotalCount)) {
		input.setLoading(false);
	}
}
