/** Lazy Stripe Customer Portal configuration (cancel/update disabled). */

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type Stripe from 'npm:stripe@23.3.0';
import {
	buildPortalConfigurationParams,
	isMatchingPortalConfiguration,
	PORTAL_CONFIGURATION_IDEMPOTENCY_KEY,
	parseStoredPortalConfigurationId,
} from './portalConfigurationHelpers.ts';

const STRIPE_SETTINGS_KEY = 'stripe';

type StripeSettingsValue = {
	portal_configuration_id?: string | null;
};

async function readStoredPortalConfigurationId(admin: SupabaseClient): Promise<string | null> {
	const { data } = await admin.from('app_settings').select('value').eq('key', STRIPE_SETTINGS_KEY).maybeSingle();
	return parseStoredPortalConfigurationId(data?.value);
}

async function writeStoredPortalConfigurationId(admin: SupabaseClient, configurationId: string): Promise<void> {
	const { data: existing } = await admin
		.from('app_settings')
		.select('value')
		.eq('key', STRIPE_SETTINGS_KEY)
		.maybeSingle();
	const previous = (existing?.value as StripeSettingsValue | null) ?? {};
	const { error } = await admin.from('app_settings').upsert(
		{
			key: STRIPE_SETTINGS_KEY,
			value: { ...previous, portal_configuration_id: configurationId },
		},
		{ onConflict: 'key' },
	);
	if (error) throw new Error(error.message);
}

async function findExistingPortalConfiguration(stripe: Stripe): Promise<string | null> {
	const listed = await stripe.billingPortal.configurations.list({ limit: 100, active: true });
	for (const config of listed.data) {
		if (isMatchingPortalConfiguration(config.metadata ?? undefined)) {
			return config.id;
		}
	}
	return null;
}

async function loadActiveStoredPortalConfiguration(admin: SupabaseClient, stripe: Stripe): Promise<string | null> {
	const stored = await readStoredPortalConfigurationId(admin);
	if (!stored) return null;
	try {
		const existing = await stripe.billingPortal.configurations.retrieve(stored);
		if (!existing.active) return null;
		return existing.id;
	} catch {
		return null;
	}
}

/**
 * Ensures a locked-down Billing Portal configuration exists and returns its id.
 * Reuses an active config with metadata mcp_key=portal_v1, or creates one.
 */
export async function ensurePortalConfiguration(admin: SupabaseClient, stripe: Stripe): Promise<string> {
	const fromStore = await loadActiveStoredPortalConfiguration(admin, stripe);
	if (fromStore) return fromStore;

	const found = await findExistingPortalConfiguration(stripe);
	if (found) {
		await writeStoredPortalConfigurationId(admin, found);
		return found;
	}

	const created = await stripe.billingPortal.configurations.create(buildPortalConfigurationParams(), {
		idempotencyKey: PORTAL_CONFIGURATION_IDEMPOTENCY_KEY,
	});
	await writeStoredPortalConfigurationId(admin, created.id);
	return created.id;
}
