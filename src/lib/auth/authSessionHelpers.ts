import type { Session } from '@supabase/supabase-js';
import type { AppRole } from '@/lib/roles';

/** Max wait for auth session + role/teacher probes before showing the offline screen. */
export const AUTH_BOOTSTRAP_TIMEOUT_MS = 2_000;

/** Cooldown between open-tab session revalidations (focus / visibility / navigation). */
export const AUTH_SESSION_REVALIDATE_COOLDOWN_MS = 5_000;

export function resolveAuthRoleFlags(role: AppRole | null, teacherUserId: string | null) {
	const isAdmin = role === 'admin';
	const isSiteAdmin = role === 'site_admin';
	const isStaff = role === 'staff';
	const isTeacher = teacherUserId !== null;
	return {
		isAdmin,
		isSiteAdmin,
		isStaff,
		isTeacher,
		isPrivileged: isAdmin || isSiteAdmin || isStaff,
	};
}

interface AuthSessionApplyPlan {
	userId: string | null;
	shouldFetchRoleAndTeacher: boolean;
	shouldClearRoleOnLogout: boolean;
}

export type AuthBackendProbeError = {
	message?: string;
	name?: string;
	code?: string;
	status?: number;
} | null;

const SESSION_INVALID_CODES = new Set([
	'session_not_found',
	'user_not_found',
	'bad_jwt',
	'PGRST301',
	'PGRST303',
	'refresh_token_not_found',
	'refresh_token_already_used',
	'session_expired',
	'invalid_grant',
]);

const SESSION_INVALID_MESSAGE =
	/auth session missing|jwt expired|session not found|invalid jwt|invalid refresh token|refresh token not found/i;

export function planAuthSessionApply(session: Session | null, clearOnLogout: boolean): AuthSessionApplyPlan {
	const userId = session?.user?.id ?? null;
	return {
		userId,
		shouldFetchRoleAndTeacher: userId !== null,
		shouldClearRoleOnLogout: userId === null && clearOnLogout,
	};
}

export function isAuthBackendUnreachableError(error: AuthBackendProbeError | undefined): boolean {
	const message = error?.message?.toLowerCase() ?? '';
	if (message.length === 0) return false;
	return (
		message.includes('failed to fetch') ||
		message.includes('networkerror') ||
		message.includes('network request failed') ||
		message.includes('fetch failed') ||
		message.includes('load failed')
	);
}

function isAuthRetryableOrServerError(error: AuthBackendProbeError | undefined): boolean {
	if (!error) return false;
	if (error.name === 'AuthRetryableFetchError') return true;
	if (typeof error.status === 'number' && error.status >= 500) return true;
	return false;
}

export function isAuthSessionInvalidError(error: AuthBackendProbeError | undefined): boolean {
	if (!error) return false;
	if (isAuthBackendUnreachableError(error) || isAuthRetryableOrServerError(error)) return false;

	if (error.name === 'AuthSessionMissingError') return true;
	if (error.code && SESSION_INVALID_CODES.has(error.code)) return true;
	if (error.status === 401) return true;
	if (error.message && SESSION_INVALID_MESSAGE.test(error.message)) return true;
	return false;
}

export function resolveUserProbeOutcome(
	user: { id: string } | null | undefined,
	error: AuthBackendProbeError,
): 'valid' | 'clear' | 'unavailable' {
	if (isAuthBackendUnreachableError(error) || isAuthRetryableOrServerError(error)) {
		return 'unavailable';
	}
	if (isAuthSessionInvalidError(error) || !user) {
		return 'clear';
	}
	return 'valid';
}

export type AuthBootstrapPlan =
	| { kind: 'unavailable' }
	| { kind: 'clear-local' }
	| { kind: 'apply'; session: Session | null; clearOnLogout: boolean };

/** Decide cold-boot action from getSession + optional getUser probe results. */
export function planAuthBootstrap(params: {
	session: Session | null;
	sessionError: AuthBackendProbeError;
	probedUser: { id: string } | null | undefined;
	userError: AuthBackendProbeError;
	userProbed: boolean;
}): AuthBootstrapPlan {
	if (params.sessionError) {
		if (
			isAuthBackendUnreachableError(params.sessionError) ||
			params.sessionError.name === 'AuthRetryableFetchError'
		) {
			return { kind: 'unavailable' };
		}
		if (isAuthSessionInvalidError(params.sessionError)) {
			return { kind: 'clear-local' };
		}
		return { kind: 'unavailable' };
	}

	if (!params.session) {
		return { kind: 'apply', session: null, clearOnLogout: false };
	}

	if (!params.userProbed) {
		return { kind: 'apply', session: params.session, clearOnLogout: false };
	}

	const outcome = resolveUserProbeOutcome(params.probedUser, params.userError);
	if (outcome === 'unavailable') return { kind: 'unavailable' };
	if (outcome === 'clear') return { kind: 'clear-local' };
	return { kind: 'apply', session: params.session, clearOnLogout: false };
}

export function resolveAuthBootstrapProbeOutcome(
	roleError: AuthBackendProbeError,
	teacherError: AuthBackendProbeError,
): 'ready' | 'unavailable' | 'session-expired' {
	if (isAuthBackendUnreachableError(roleError) || isAuthBackendUnreachableError(teacherError)) {
		return 'unavailable';
	}
	if (isAuthSessionInvalidError(roleError) || isAuthSessionInvalidError(teacherError)) {
		return 'session-expired';
	}
	return 'ready';
}

export function shouldVerifySessionOnApiResponse(
	url: string,
	authHeader: string | null,
	status: number,
	publishableKey: string,
): boolean {
	if (status !== 401) return false;
	if (!authHeader?.startsWith('Bearer ')) return false;
	const token = authHeader.slice('Bearer '.length);
	if (!token || token === publishableKey) return false;

	const path = (() => {
		try {
			return new URL(url, 'http://localhost').pathname;
		} catch {
			return url;
		}
	})();

	return path.includes('/rest/v1/') || path.includes('/functions/v1/');
}

export function runAuthSessionSideEffects(params: {
	plan: AuthSessionApplyPlan;
	fetchRole: (userId: string) => Promise<AuthBackendProbeError>;
	fetchTeacher: (userId: string) => Promise<AuthBackendProbeError>;
	clearRoleState: () => void;
	onLoadingComplete: () => void;
	onBackendUnavailable: () => void;
	onSessionExpired: () => void;
}): void {
	if (params.plan.shouldFetchRoleAndTeacher && params.plan.userId) {
		void Promise.all([params.fetchRole(params.plan.userId), params.fetchTeacher(params.plan.userId)])
			.then(([roleError, teacherError]) => {
				const outcome = resolveAuthBootstrapProbeOutcome(roleError, teacherError);
				if (outcome === 'unavailable') {
					params.onBackendUnavailable();
					return;
				}
				if (outcome === 'session-expired') {
					params.onSessionExpired();
					return;
				}
				params.onLoadingComplete();
			})
			.catch(() => {
				params.onBackendUnavailable();
			});
		return;
	}
	if (params.plan.shouldClearRoleOnLogout) {
		params.clearRoleState();
	}
	params.onLoadingComplete();
}
