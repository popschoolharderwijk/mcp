import { describe, expect, it } from 'bun:test';
import {
	buildPortalConfigurationParams,
	isMatchingPortalConfiguration,
	PORTAL_CONFIGURATION_METADATA_KEY,
	PORTAL_CONFIGURATION_METADATA_VALUE,
	parseStoredPortalConfigurationId,
} from '../../../supabase/functions/_shared/stripe/portalConfigurationHelpers';

describe('buildPortalConfigurationParams', () => {
	it('enables payment and customer updates while disabling subscription cancel and update', () => {
		const params = buildPortalConfigurationParams();
		expect(params.features.payment_method_update.enabled).toBe(true);
		expect(params.features.invoice_history.enabled).toBe(true);
		expect(params.features.customer_update.enabled).toBe(true);
		expect(params.features.customer_update.allowed_updates).toEqual(['email', 'address']);
		expect(params.features.subscription_cancel.enabled).toBe(false);
		expect(params.features.subscription_update.enabled).toBe(false);
		expect(params.metadata[PORTAL_CONFIGURATION_METADATA_KEY]).toBe(PORTAL_CONFIGURATION_METADATA_VALUE);
	});

	it('matches only the portal_v1 metadata marker', () => {
		expect(isMatchingPortalConfiguration({ mcp_key: 'portal_v1' })).toBe(true);
		expect(isMatchingPortalConfiguration({ mcp_key: 'other' })).toBe(false);
		expect(isMatchingPortalConfiguration(undefined)).toBe(false);
	});
});

describe('parseStoredPortalConfigurationId', () => {
	it('returns a trimmed id from stripe settings JSON and rejects empty values', () => {
		expect(parseStoredPortalConfigurationId({ portal_configuration_id: '  bpc_123  ' })).toBe('bpc_123');
		expect(parseStoredPortalConfigurationId({ portal_configuration_id: '   ' })).toBeNull();
		expect(parseStoredPortalConfigurationId({ portal_configuration_id: 12 })).toBeNull();
		expect(parseStoredPortalConfigurationId(null)).toBeNull();
	});
});
