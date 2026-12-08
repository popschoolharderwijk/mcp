import { describe, expect, it } from 'bun:test';
import { logNewErrorToasts } from '../../../src/lib/toast/toastErrorConsoleHelpers';

describe('logNewErrorToasts', () => {
	it('logs each error toast once and skips non-error toasts', () => {
		const loggedIds = new Set<string | number>();
		const calls: unknown[][] = [];
		const logError = (...args: unknown[]) => {
			calls.push(args);
		};

		logNewErrorToasts(
			loggedIds,
			[
				{ id: 1, type: 'success', title: 'ok' },
				{ id: 2, type: 'error', title: 'Fout bij laden', description: 'Details' },
				{ id: 2, type: 'error', title: 'Fout bij laden', description: 'Details' },
				{ id: 3, type: 'error', title: { nested: true } },
			],
			logError,
		);

		expect(calls).toEqual([['Fout bij laden', 'Details'], ['Toast error']]);
		expect(loggedIds.has(2)).toBe(true);
		expect(loggedIds.has(3)).toBe(true);
	});
});
