import { describe, expect, it } from 'bun:test';
import { NAV_DESCRIPTIONS, NAV_ICONS, NAV_LABELS } from '../../../src/config/nav-items';

describe('NAV_LABELS and NAV_ICONS', () => {
	it('exposes the same keys on labels and icons', () => {
		expect(Object.keys(NAV_LABELS)).toEqual(Object.keys(NAV_ICONS));
	});
});

describe('NAV_DESCRIPTIONS', () => {
	it('exposes only known page-description keys as a subset of NAV_LABELS', () => {
		expect(Object.keys(NAV_LABELS)).toEqual(expect.arrayContaining(Object.keys(NAV_DESCRIPTIONS)));
	});
});
