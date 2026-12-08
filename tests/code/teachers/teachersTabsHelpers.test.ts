import { describe, expect, it } from 'bun:test';
import {
	parseTeachersTabFromPath,
	resolveTeachersPageAccess,
	resolveTeachersTabRoute,
} from '../../../src/lib/teachers/teachersTabsHelpers';

describe('parseTeachersTabFromPath', () => {
	it('maps the availability path and defaults other teacher paths to overview', () => {
		expect(parseTeachersTabFromPath('/teachers/availability')).toBe('availability');
		expect(parseTeachersTabFromPath('/teachers')).toBe('overview');
		expect(parseTeachersTabFromPath('/teachers/abc')).toBe('overview');
	});
});

describe('resolveTeachersTabRoute', () => {
	it('keeps overview at /teachers and availability on its reserved segment', () => {
		expect(resolveTeachersTabRoute('overview')).toBe('/teachers');
		expect(resolveTeachersTabRoute('availability')).toBe('/teachers/availability');
	});
});

describe('resolveTeachersPageAccess', () => {
	it('waits while auth is loading', () => {
		expect(resolveTeachersPageAccess(true, true, true, 'overview')).toEqual({ kind: 'auth-loading' });
	});

	it('forbids overview without teacher-manage rights and availability without privileged access', () => {
		expect(resolveTeachersPageAccess(false, false, true, 'overview')).toEqual({ kind: 'forbidden' });
		expect(resolveTeachersPageAccess(false, true, false, 'availability')).toEqual({ kind: 'forbidden' });
	});

	it('shows tabs only when the user can manage teachers', () => {
		expect(resolveTeachersPageAccess(false, true, true, 'overview')).toEqual({
			kind: 'ok',
			showTabs: true,
		});
		expect(resolveTeachersPageAccess(false, false, true, 'availability')).toEqual({
			kind: 'ok',
			showTabs: false,
		});
	});
});
