import { describe, expect, it } from 'bun:test';
import {
	buildAgreementDetailTabItems,
	parseAgreementDetailTab,
	resolveAgreementDetailTabRedirect,
	resolveAgreementDetailTabRoute,
} from '../../../src/lib/agreements/agreementDetailTabsHelpers';

describe('agreementDetailTabsHelpers', () => {
	it('defaults unknown tab params to overview and builds canonical routes', () => {
		expect(parseAgreementDetailTab(undefined)).toBe('overview');
		expect(parseAgreementDetailTab('nope')).toBe('overview');
		expect(resolveAgreementDetailTabRoute('agr-1', 'overview')).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRoute('agr-1', 'stripe')).toBe('/agreements/agr-1/stripe');
		expect(resolveAgreementDetailTabRoute('agr-1', 'manage')).toBe('/agreements/agr-1/manage');
	});

	it('redirects invalid or forbidden manage tabs to the canonical overview path', () => {
		expect(resolveAgreementDetailTabRedirect('agr-1', undefined, true)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'stripe', true)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'manage', true)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'stripe', false)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'manage', false)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'overview', true)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'unknown', true)).toBe('/agreements/agr-1');
	});

	it('hides Stripe and manage tabs when the viewer cannot manage', () => {
		expect(buildAgreementDetailTabItems(true).map((item) => item.value)).toEqual(['overview', 'stripe', 'manage']);
		expect(buildAgreementDetailTabItems(false).map((item) => item.value)).toEqual(['overview']);
	});
});
