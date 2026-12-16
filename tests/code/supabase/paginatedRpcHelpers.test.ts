import { describe, expect, it } from 'bun:test';
import {
	applyPaginatedLoadOutcome,
	buildBasePaginatedRpcParams,
	mapPaginatedRpcResponse,
	runGuardedPaginatedPageLoad,
} from '../../../src/lib/supabase/paginatedRpcHelpers';

describe('buildBasePaginatedRpcParams', () => {
	it('derives offset from currentPage and rowsPerPage', () => {
		expect(
			buildBasePaginatedRpcParams({
				currentPage: 3,
				rowsPerPage: 25,
				search: 'piano',
				sortColumn: 'name',
				sortDirection: 'asc',
			}),
		).toEqual({
			p_limit: 25,
			p_offset: 50,
			p_search: 'piano',
			p_sort_column: 'name',
			p_sort_direction: 'asc',
		});
	});

	it('omits empty search and missing sort column, using default sort direction', () => {
		expect(
			buildBasePaginatedRpcParams({
				limit: 10,
				offset: 0,
				search: '   ',
				sortColumn: null,
				sortDirection: null,
				defaultSortDirection: 'desc',
			}),
		).toEqual({
			p_limit: 10,
			p_offset: 0,
			p_search: undefined,
			p_sort_column: undefined,
			p_sort_direction: 'desc',
		});
	});
});

describe('mapPaginatedRpcResponse', () => {
	it('maps rows and total count from a full payload', () => {
		const mapped = mapPaginatedRpcResponse(
			{ data: [{ id: 'a' }, { id: 'b' }], total_count: 9, limit: 2, offset: 0 },
			(row) => row.id,
		);
		expect(mapped).toEqual({ rows: ['a', 'b'], totalCount: 9 });
	});

	it('treats null and missing fields as empty data with zero total', () => {
		expect(mapPaginatedRpcResponse(null, (row: { id: string }) => row.id)).toEqual({
			rows: [],
			totalCount: 0,
		});
		expect(
			mapPaginatedRpcResponse(
				{ data: undefined as unknown as [], total_count: undefined as unknown as number, limit: 0, offset: 0 },
				(row: { id: string }) => row.id,
			),
		).toEqual({ rows: [], totalCount: 0 });
	});
});

describe('applyPaginatedLoadOutcome', () => {
	it('applies success rows and returns true', () => {
		let rows: string[] = [];
		let totalCount = -1;
		const shouldStop = applyPaginatedLoadOutcome(
			{ kind: 'success', rows: ['one'], totalCount: 4 },
			(next) => {
				rows = next;
			},
			(count) => {
				totalCount = count;
			},
		);
		expect(shouldStop).toBe(true);
		expect(rows).toEqual(['one']);
		expect(totalCount).toBe(4);
	});

	it('returns false for skipped and leaves state unchanged on error', () => {
		let rows: string[] = ['keep'];
		let totalCount = 7;
		expect(
			applyPaginatedLoadOutcome<string>(
				{ kind: 'skipped' },
				(next) => {
					rows = next;
				},
				(count) => {
					totalCount = count;
				},
			),
		).toBe(false);
		expect(
			applyPaginatedLoadOutcome<string>(
				{ kind: 'error' },
				(next) => {
					rows = next;
				},
				(count) => {
					totalCount = count;
				},
			),
		).toBe(true);
		expect(rows).toEqual(['keep']);
		expect(totalCount).toBe(7);
	});
});

describe('runGuardedPaginatedPageLoad', () => {
	it('applies success and clears loading when the request is still current', async () => {
		const loadSeqRef = { current: 0 };
		let loading = true;
		let rows: string[] = [];
		let totalCount = 0;
		await runGuardedPaginatedPageLoad({
			loadSeqRef,
			setLoading: (value) => {
				loading = value;
			},
			setRows: (next) => {
				rows = next;
			},
			setTotalCount: (count) => {
				totalCount = count;
			},
			execute: async () => ({ kind: 'success', rows: ['a'], totalCount: 3 }),
		});
		expect(loadSeqRef.current).toBe(1);
		expect(rows).toEqual(['a']);
		expect(totalCount).toBe(3);
		expect(loading).toBe(false);
	});

	it('drops stale responses without clearing loading', async () => {
		const loadSeqRef = { current: 0 };
		let loading = true;
		let rows: string[] = ['keep'];
		await runGuardedPaginatedPageLoad({
			loadSeqRef,
			setLoading: (value) => {
				loading = value;
			},
			setRows: (next) => {
				rows = next;
			},
			setTotalCount: () => {},
			execute: async () => {
				loadSeqRef.current = 99;
				return { kind: 'success', rows: ['stale'], totalCount: 1 };
			},
		});
		expect(rows).toEqual(['keep']);
		expect(loading).toBe(true);
	});
});
