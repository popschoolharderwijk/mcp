import { describe, expect, it } from 'bun:test';
import {
	buildMandatesPaginatedRpcParams,
	runMandatesPanelLoad,
} from '../../../src/lib/subscriptions/awaitingMandateLoad';
import type { PaginatedLoadOutcome } from '../../../src/lib/supabase/paginatedRpcHelpers';

describe('awaitingMandateLoad', () => {
	it('builds paginated RPC params with tab, offset from page, and trimmed-empty search omitted', () => {
		expect(
			buildMandatesPaginatedRpcParams({
				tab: 'pending',
				currentPage: 2,
				rowsPerPage: 25,
				search: '   ',
				sortColumn: 'days_waiting',
				sortDirection: 'desc',
			}),
		).toEqual({
			p_limit: 25,
			p_offset: 25,
			p_search: undefined,
			p_sort_column: 'days_waiting',
			p_sort_direction: 'desc',
			p_tab: 'pending',
		});
	});

	it('silent panel load does not set loading true and keeps previous rows when payload is unchanged', async () => {
		const previous = [{ id: 'a' }];
		let rows = previous;
		let totalCount = 3;
		const loadingCalls: boolean[] = [];
		const loadSeqRef = { current: 0 };

		await runMandatesPanelLoad({
			loadSeqRef,
			silent: true,
			setLoading: (value) => {
				loadingCalls.push(value);
			},
			setRows: (update) => {
				rows = typeof update === 'function' ? update(rows) : update;
			},
			setTotalCount: (update) => {
				totalCount = typeof update === 'function' ? update(totalCount) : update;
			},
			execute: async (): Promise<PaginatedLoadOutcome<{ id: string }>> => ({
				kind: 'success',
				rows: [{ id: 'a' }],
				totalCount: 3,
			}),
		});

		expect(loadingCalls).toEqual([false]);
		expect(rows).toBe(previous);
		expect(totalCount).toBe(3);
	});

	it('visible panel load sets loading and replaces rows', async () => {
		let rows: Array<{ id: string }> = [];
		let totalCount = 0;
		const loadingCalls: boolean[] = [];
		const loadSeqRef = { current: 0 };

		await runMandatesPanelLoad({
			loadSeqRef,
			silent: false,
			setLoading: (value) => {
				loadingCalls.push(value);
			},
			setRows: (update) => {
				rows = typeof update === 'function' ? update(rows) : update;
			},
			setTotalCount: (update) => {
				totalCount = typeof update === 'function' ? update(totalCount) : update;
			},
			execute: async (): Promise<PaginatedLoadOutcome<{ id: string }>> => ({
				kind: 'success',
				rows: [{ id: 'b' }],
				totalCount: 1,
			}),
		});

		expect(loadingCalls).toEqual([true, false]);
		expect(rows).toEqual([{ id: 'b' }]);
		expect(totalCount).toBe(1);
	});

	it('silent refresh superseding an in-flight visible load ignores stale rows and clears loading', async () => {
		let rows: Array<{ id: string }> = [{ id: 'old' }];
		let totalCount = 1;
		let loading = false;
		const loadSeqRef = { current: 0 };

		let resolveVisible!: (outcome: PaginatedLoadOutcome<{ id: string }>) => void;
		const visibleOutcome = new Promise<PaginatedLoadOutcome<{ id: string }>>((resolve) => {
			resolveVisible = resolve;
		});

		const visibleDone = runMandatesPanelLoad({
			loadSeqRef,
			silent: false,
			setLoading: (value) => {
				loading = value;
			},
			setRows: (update) => {
				rows = typeof update === 'function' ? update(rows) : update;
			},
			setTotalCount: (update) => {
				totalCount = typeof update === 'function' ? update(totalCount) : update;
			},
			execute: async () => visibleOutcome,
		});

		expect(loading).toBe(true);

		await runMandatesPanelLoad({
			loadSeqRef,
			silent: true,
			setLoading: (value) => {
				loading = value;
			},
			setRows: (update) => {
				rows = typeof update === 'function' ? update(rows) : update;
			},
			setTotalCount: (update) => {
				totalCount = typeof update === 'function' ? update(totalCount) : update;
			},
			execute: async (): Promise<PaginatedLoadOutcome<{ id: string }>> => ({
				kind: 'success',
				rows: [{ id: 'fresh' }],
				totalCount: 2,
			}),
		});

		expect(loading).toBe(false);
		expect(rows).toEqual([{ id: 'fresh' }]);
		expect(totalCount).toBe(2);

		resolveVisible({
			kind: 'success',
			rows: [{ id: 'stale' }],
			totalCount: 99,
		});
		await visibleDone;

		expect(rows).toEqual([{ id: 'fresh' }]);
		expect(totalCount).toBe(2);
		expect(loading).toBe(false);
	});
});
