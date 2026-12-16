import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveUserProbeOutcome, shouldVerifySessionOnApiResponse } from '@/lib/auth/authSessionHelpers';
import type { Database } from './types';

/**
 * localdev: same-origin so the Vite proxy can reach the loopback-only native API
 * (Docker publishes cannot hit 127.0.0.1 inside the workspace container).
 */
function resolveSupabaseUrl(): string | undefined {
	if (import.meta.env.MODE === 'localdev' && typeof window !== 'undefined') {
		return window.location.origin;
	}
	return import.meta.env.VITE_SUPABASE_URL;
}

const SUPABASE_URL = resolveSupabaseUrl();
// Local `supabase status` exports VITE_SUPABASE_PUBLISHABLE_KEY; remote env files use *_DEFAULT_KEY.
const SUPABASE_PUBLISHABLE_KEY =
	import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
	throw new Error(
		'Missing Supabase environment variables. Ensure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) are configured.',
	);
}

/** Browser `localStorage`, or in-memory for Bun/Node tests without a DOM. */
function resolveAuthStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
	if (typeof localStorage !== 'undefined') {
		return localStorage;
	}
	const memory = new Map<string, string>();
	return {
		getItem: (key) => memory.get(key) ?? null,
		setItem: (key, value) => {
			memory.set(key, value);
		},
		removeItem: (key) => {
			memory.delete(key);
		},
	};
}

let supabaseRef: SupabaseClient<Database> | null = null;
let sessionVerifyInFlight: Promise<void> | null = null;

function resolveRequestUrl(input: RequestInfo | URL): string {
	if (typeof input === 'string') return input;
	if (input instanceof URL) return input.href;
	return input.url;
}

function resolveAuthorizationHeader(input: RequestInfo | URL, init?: RequestInit): string | null {
	const fromInit = new Headers(init?.headers).get('Authorization');
	if (fromInit) return fromInit;
	if (typeof input === 'string' || input instanceof URL) return null;
	return new Headers(input.headers).get('Authorization');
}

async function verifySessionAfterUnauthorizedResponse(): Promise<void> {
	const client = supabaseRef;
	if (!client) return;
	if (sessionVerifyInFlight) {
		await sessionVerifyInFlight;
		return;
	}

	sessionVerifyInFlight = (async () => {
		try {
			const {
				data: { user },
				error,
			} = await client.auth.getUser();
			if (resolveUserProbeOutcome(user, error) === 'clear') {
				await client.auth.signOut({ scope: 'local' });
			}
		} catch {
			// Ignore transient failures; bootstrap/revalidation cover prolonged outages.
		} finally {
			sessionVerifyInFlight = null;
		}
	})();

	await sessionVerifyInFlight;
}

const sessionGuardedFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
	const response = await fetch(input, init);
	if (
		shouldVerifySessionOnApiResponse(
			resolveRequestUrl(input),
			resolveAuthorizationHeader(input, init),
			response.status,
			SUPABASE_PUBLISHABLE_KEY,
		)
	) {
		void verifySessionAfterUnauthorizedResponse();
	}
	return response;
};

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
	global: {
		fetch: sessionGuardedFetch as typeof fetch,
	},
	auth: {
		storage: resolveAuthStorage(),
		persistSession: true,
		autoRefreshToken: true,
		detectSessionInUrl: true,
	},
});

supabaseRef = supabase;
