import { describe, expect, it } from 'bun:test';
import {
	buildAccountTabItems,
	isAccountTab,
	resolveAccountTabRedirect,
} from '../../../src/lib/account/accountPageControllerHelpers';

describe('isAccountTab', () => {
	it('rejects unknown tab ids', () => {
		expect(isAccountTab('billing')).toBe(false);
	});
});

describe('resolveAccountTabRedirect', () => {
	it('sends parent tab away when the user has no students row', () => {
		expect(resolveAccountTabRedirect('parent', false)).toBe('personal');
		expect(resolveAccountTabRedirect('parent', true)).toBeNull();
		expect(resolveAccountTabRedirect('address', false)).toBeNull();
	});
});

describe('buildAccountTabItems', () => {
	it('includes parent only when a students row exists', () => {
		expect(buildAccountTabItems(false).map((item) => item.value)).toEqual([
			'personal',
			'address',
			'appearance',
			'security',
			'danger',
		]);
		expect(buildAccountTabItems(true).map((item) => item.value)).toEqual([
			'personal',
			'address',
			'parent',
			'appearance',
			'security',
			'danger',
		]);
	});
});
