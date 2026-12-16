import { toast } from 'sonner';
import { mapPaginatedRpcResponse, type PaginatedLoadOutcome } from '@/lib/supabase/paginatedRpcHelpers';
import type { PaginatedRpcResponse } from '@/types/pagination';

interface ExecutePaginatedRpcLoadParams<TRaw, TRow> {
	hasAccess: boolean;
	authLoading?: boolean;
	errorToast: string;
	logLabel: string;
	invoke: () => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
	mapRow: (row: TRaw) => TRow;
	enrichRows?: (rows: TRow[]) => Promise<TRow[]>;
	isCurrent?: () => boolean;
}

export async function executePaginatedRpcLoad<TRaw, TRow>(
	params: ExecutePaginatedRpcLoadParams<TRaw, TRow>,
): Promise<PaginatedLoadOutcome<TRow>> {
	if (params.authLoading || !params.hasAccess) {
		return { kind: 'skipped' };
	}

	const shouldApply = () => params.isCurrent?.() ?? true;

	try {
		const { data, error } = await params.invoke();

		if (error) {
			console.error(`Error loading ${params.logLabel}:`, error);
			if (shouldApply()) {
				toast.error(params.errorToast);
			}
			return { kind: 'error' };
		}

		const mapped = mapPaginatedRpcResponse(data as PaginatedRpcResponse<TRaw> | null | undefined, params.mapRow);
		const rows = params.enrichRows ? await params.enrichRows(mapped.rows) : mapped.rows;

		if (!shouldApply()) {
			return { kind: 'skipped' };
		}

		return {
			kind: 'success',
			rows,
			totalCount: mapped.totalCount,
		};
	} catch (loadError) {
		console.error(`Error loading ${params.logLabel}:`, loadError);
		if (shouldApply()) {
			toast.error(params.errorToast);
		}
		return { kind: 'error' };
	}
}
