/** Stripe Customer Portal configuration payload (cancel/update off). */

export const PORTAL_CONFIGURATION_METADATA_KEY = 'mcp_key';
export const PORTAL_CONFIGURATION_METADATA_VALUE = 'portal_v1';
export const PORTAL_CONFIGURATION_IDEMPOTENCY_KEY = 'mcp_portal_config_v1';

type PortalConfigurationCreateParams = {
	business_profile?: { headline?: string };
	features: {
		customer_update: {
			enabled: boolean;
			allowed_updates: Array<'email' | 'address' | 'name' | 'phone' | 'tax_id'>;
		};
		invoice_history: { enabled: boolean };
		payment_method_update: { enabled: boolean };
		subscription_cancel: { enabled: boolean };
		subscription_update: { enabled: boolean };
	};
	metadata: Record<string, string>;
};

/** Read a stored Billing Portal configuration id from stripe app_settings JSON. */
export function parseStoredPortalConfigurationId(value: unknown): string | null {
	if (!value || typeof value !== 'object') return null;
	const id = (value as { portal_configuration_id?: unknown }).portal_configuration_id;
	if (typeof id !== 'string') return null;
	const trimmed = id.trim();
	return trimmed.length > 0 ? trimmed : null;
}

/** Feature flags for the locked-down portal (no subscription cancel/update). */
export function buildPortalConfigurationParams(): PortalConfigurationCreateParams {
	return {
		features: {
			payment_method_update: { enabled: true },
			invoice_history: { enabled: true },
			customer_update: {
				enabled: true,
				allowed_updates: ['email', 'address'],
			},
			subscription_cancel: { enabled: false },
			subscription_update: { enabled: false },
		},
		metadata: {
			[PORTAL_CONFIGURATION_METADATA_KEY]: PORTAL_CONFIGURATION_METADATA_VALUE,
		},
	};
}

export function isMatchingPortalConfiguration(metadata: Record<string, string> | null | undefined): boolean {
	return metadata?.[PORTAL_CONFIGURATION_METADATA_KEY] === PORTAL_CONFIGURATION_METADATA_VALUE;
}
