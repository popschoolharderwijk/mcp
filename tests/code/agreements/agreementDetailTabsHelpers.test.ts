import { describe, expect, it } from 'bun:test';
import {
	buildAgreementDetailTabItems,
	isAgreementDetailTabId,
	parseAgreementDetailTab,
	resolveAgreementDetailEditRoute,
	resolveAgreementDetailTabRedirect,
	resolveAgreementDetailTabRoute,
} from '../../../src/lib/agreements/agreementDetailTabsHelpers';

describe('agreementDetailTabsHelpers', () => {
	it('defaults unknown tab params to overview', () => {
		expect(parseAgreementDetailTab(undefined)).toBe('overview');
		expect(parseAgreementDetailTab('nope')).toBe('overview');
		expect(isAgreementDetailTabId('stripe')).toBe(true);
		expect(isAgreementDetailTabId('edit')).toBe(false);
	});

	it('builds canonical routes and omits default tab from the path', () => {
		expect(resolveAgreementDetailTabRoute('agr-1', 'overview')).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRoute('agr-1', 'stripe')).toBe('/agreements/agr-1/stripe');
		expect(resolveAgreementDetailEditRoute('agr-1')).toBe('/agreements/agr-1/edit');
	});

	it('redirects invalid or forbidden stripe tabs to the canonical overview path', () => {
		expect(resolveAgreementDetailTabRedirect('agr-1', undefined, true)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'stripe', true)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'stripe', false)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'overview', true)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'unknown', true)).toBe('/agreements/agr-1');
	});

	it('hides the Stripe tab when the viewer is not privileged', () => {
		expect(buildAgreementDetailTabItems(true).map((item) => item.value)).toEqual(['overview', 'stripe']);
		expect(buildAgreementDetailTabItems(false).map((item) => item.value)).toEqual(['overview']);
	});
});
