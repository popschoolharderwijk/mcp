import { describe, expect, it } from 'bun:test';
import { resolveBoardSource } from '../../../planning/generate';

describe('resolveBoardSource', () => {
	it('defaults to login when neither flag is set', () => {
		expect(resolveBoardSource(['bun', 'planning/generate.ts'], '/workspace/planning')).toEqual({
			kind: 'login',
		});
	});

	it('rejects --login together with --json', () => {
		expect(() => resolveBoardSource(['--login', '--json', 'trello.json'], '/workspace/planning')).toThrow(
			'Use either --login or --json <path>, not both',
		);
	});

	it('requires an explicit path after --json', () => {
		expect(() => resolveBoardSource(['--json'], '/workspace/planning')).toThrow(
			'--json requires a path (e.g. --json trello.json)',
		);
	});

	it('treats the next flag as missing path after --json', () => {
		expect(() => resolveBoardSource(['--json', '--settings', 'settings.json'], '/workspace/planning')).toThrow(
			'--json requires a path (e.g. --json trello.json)',
		);
	});

	it('resolves --json path under the planning root', () => {
		expect(resolveBoardSource(['--json', 'trello.json'], '/workspace/planning')).toEqual({
			kind: 'json',
			path: '/workspace/planning/trello.json',
		});
	});
});
