import { describe, expect, it } from 'bun:test';
import {
	isAuthBackendUnreachableError,
	isAuthSessionInvalidError,
	planAuthBootstrap,
	planAuthSessionApply,
	resolveAuthBootstrapProbeOutcome,
	resolveAuthRoleFlags,
	resolveUserProbeOutcome,
	runAuthSessionSideEffects,
	shouldVerifySessionOnApiResponse,
} from '../../../src/lib/auth/authSessionHelpers';

describe('planAuthSessionApply', () => {
	it('plans role fetch when session has a user', () => {
		expect(planAuthSessionApply({ user: { id: 'user-1' } } as never, false)).toEqual({
			userId: 'user-1',
			shouldFetchRoleAndTeacher: true,
			shouldClearRoleOnLogout: false,
		});
	});

	it('clears role on logout when session is missing', () => {
		expect(planAuthSessionApply(null, true)).toEqual({
			userId: null,
			shouldFetchRoleAndTeacher: false,
			shouldClearRoleOnLogout: true,
		});
	});

	it('does not clear role when initial session is missing', () => {
		expect(planAuthSessionApply(null, false)).toEqual({
			userId: null,
			shouldFetchRoleAndTeacher: false,
			shouldClearRoleOnLogout: false,
		});
	});
});

describe('isAuthBackendUnreachableError', () => {
	it('returns true for failed to fetch', () => {
		expect(isAuthBackendUnreachableError({ message: 'Failed to fetch' })).toBe(true);
	});

	it('returns false for ordinary database errors', () => {
		expect(isAuthBackendUnreachableError({ message: 'permission denied for table user_roles' })).toBe(false);
	});

	it('returns false when error is missing', () => {
		expect(isAuthBackendUnreachableError(null)).toBe(false);
	});
});

describe('isAuthSessionInvalidError', () => {
	it('detects AuthSessionMissingError and session codes', () => {
		expect(isAuthSessionInvalidError({ name: 'AuthSessionMissingError', message: 'Auth session missing!' })).toBe(
			true,
		);
		expect(isAuthSessionInvalidError({ code: 'session_not_found', message: 'Session not found' })).toBe(true);
		expect(isAuthSessionInvalidError({ code: 'PGRST301', message: 'JWT expired' })).toBe(true);
		expect(isAuthSessionInvalidError({ status: 401, message: 'Unauthorized' })).toBe(true);
	});

	it('detects GoTrue refresh-token failures after db reset or expiry', () => {
		expect(
			isAuthSessionInvalidError({
				status: 400,
				code: 'refresh_token_not_found',
				message: 'Invalid Refresh Token: Refresh Token Not Found',
			}),
		).toBe(true);
		expect(isAuthSessionInvalidError({ code: 'refresh_token_already_used', message: 'already used' })).toBe(true);
		expect(isAuthSessionInvalidError({ code: 'session_expired', message: 'Session expired' })).toBe(true);
		expect(isAuthSessionInvalidError({ code: 'invalid_grant', message: 'invalid_grant' })).toBe(true);
	});

	it('returns false for unreachable or retryable backend errors', () => {
		expect(isAuthSessionInvalidError({ message: 'Failed to fetch' })).toBe(false);
		expect(isAuthSessionInvalidError({ name: 'AuthRetryableFetchError', message: 'fetch failed' })).toBe(false);
		expect(isAuthSessionInvalidError({ status: 503, message: 'Service Unavailable' })).toBe(false);
	});
});

describe('resolveUserProbeOutcome', () => {
	it('returns valid when a user is present without session errors', () => {
		expect(resolveUserProbeOutcome({ id: 'user-1' }, null)).toBe('valid');
	});

	it('returns clear when the session is missing or invalid', () => {
		expect(resolveUserProbeOutcome(null, null)).toBe('clear');
		expect(
			resolveUserProbeOutcome(null, { name: 'AuthSessionMissingError', message: 'Auth session missing!' }),
		).toBe('clear');
		expect(resolveUserProbeOutcome({ id: 'user-1' }, { code: 'session_not_found', message: 'gone' })).toBe('clear');
		expect(
			resolveUserProbeOutcome(
				{ id: 'user-1' },
				{
					status: 400,
					code: 'refresh_token_not_found',
					message: 'Invalid Refresh Token: Refresh Token Not Found',
				},
			),
		).toBe('clear');
	});

	it('returns unavailable when the auth backend cannot be reached', () => {
		expect(resolveUserProbeOutcome(null, { message: 'Failed to fetch' })).toBe('unavailable');
		expect(resolveUserProbeOutcome(null, { name: 'AuthRetryableFetchError', message: 'retry' })).toBe(
			'unavailable',
		);
	});
});

describe('planAuthBootstrap', () => {
	it('clears local auth when getSession reports a dead session', () => {
		expect(
			planAuthBootstrap({
				session: null,
				sessionError: { name: 'AuthSessionMissingError', message: 'Auth session missing!' },
				probedUser: null,
				userError: null,
				userProbed: false,
			}),
		).toEqual({ kind: 'clear-local' });
	});

	it('clears local auth when getSession reports a missing refresh token', () => {
		expect(
			planAuthBootstrap({
				session: null,
				sessionError: {
					status: 400,
					code: 'refresh_token_not_found',
					message: 'Invalid Refresh Token: Refresh Token Not Found',
				},
				probedUser: null,
				userError: null,
				userProbed: false,
			}),
		).toEqual({ kind: 'clear-local' });
	});

	it('marks unavailable when getSession cannot reach the auth backend', () => {
		expect(
			planAuthBootstrap({
				session: null,
				sessionError: { message: 'Failed to fetch' },
				probedUser: null,
				userError: null,
				userProbed: false,
			}),
		).toEqual({ kind: 'unavailable' });
	});

	it('applies a validated session after getUser succeeds', () => {
		const session = { user: { id: 'user-1' } } as never;
		expect(
			planAuthBootstrap({
				session,
				sessionError: null,
				probedUser: { id: 'user-1' },
				userError: null,
				userProbed: true,
			}),
		).toEqual({
			kind: 'apply',
			session,
			clearOnLogout: false,
		});
	});

	it('clears local auth when getUser reports the cached JWT is dead', () => {
		expect(
			planAuthBootstrap({
				session: { user: { id: 'user-1' } } as never,
				sessionError: null,
				probedUser: null,
				userError: { code: 'session_not_found', message: 'Session not found' },
				userProbed: true,
			}),
		).toEqual({ kind: 'clear-local' });
	});
});

describe('resolveAuthBootstrapProbeOutcome', () => {
	it('marks unavailable when role probe cannot reach the backend', () => {
		expect(resolveAuthBootstrapProbeOutcome({ message: 'Failed to fetch' }, null)).toBe('unavailable');
	});

	it('marks session-expired when probes return JWT or session errors', () => {
		expect(resolveAuthBootstrapProbeOutcome(null, { message: 'JWT expired' })).toBe('session-expired');
		expect(resolveAuthBootstrapProbeOutcome({ code: 'PGRST301', message: 'JWT expired' }, null)).toBe(
			'session-expired',
		);
	});

	it('marks ready when probes succeed', () => {
		expect(resolveAuthBootstrapProbeOutcome(null, null)).toBe('ready');
	});
});

describe('shouldVerifySessionOnApiResponse', () => {
	it('verifies only authenticated PostgREST or function 401s', () => {
		expect(
			shouldVerifySessionOnApiResponse(
				'https://example.supabase.co/rest/v1/profiles',
				'Bearer user-jwt',
				401,
				'anon-key',
			),
		).toBe(true);
		expect(
			shouldVerifySessionOnApiResponse(
				'https://example.supabase.co/functions/v1/delete-account',
				'Bearer user-jwt',
				401,
				'anon-key',
			),
		).toBe(true);
	});

	it('skips anon-key, auth endpoints, and non-401 responses', () => {
		expect(
			shouldVerifySessionOnApiResponse(
				'https://example.supabase.co/rest/v1/profiles',
				'Bearer anon-key',
				401,
				'anon-key',
			),
		).toBe(false);
		expect(
			shouldVerifySessionOnApiResponse(
				'https://example.supabase.co/auth/v1/user',
				'Bearer user-jwt',
				401,
				'anon-key',
			),
		).toBe(false);
		expect(
			shouldVerifySessionOnApiResponse(
				'https://example.supabase.co/rest/v1/profiles',
				'Bearer user-jwt',
				403,
				'anon-key',
			),
		).toBe(false);
	});
});

describe('runAuthSessionSideEffects', () => {
	it('fetches role and teacher when session has a user', async () => {
		let completed = false;
		let unavailable = false;
		let expired = false;
		const calls: string[] = [];
		runAuthSessionSideEffects({
			plan: {
				userId: 'user-1',
				shouldFetchRoleAndTeacher: true,
				shouldClearRoleOnLogout: false,
			},
			fetchRole: async (userId) => {
				calls.push(`role:${userId}`);
				return null;
			},
			fetchTeacher: async (userId) => {
				calls.push(`teacher:${userId}`);
				return null;
			},
			clearRoleState: () => {
				calls.push('clear');
			},
			onLoadingComplete: () => {
				completed = true;
			},
			onBackendUnavailable: () => {
				unavailable = true;
			},
			onSessionExpired: () => {
				expired = true;
			},
		});
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		expect(calls).toEqual(['role:user-1', 'teacher:user-1']);
		expect(completed).toBe(true);
		expect(unavailable).toBe(false);
		expect(expired).toBe(false);
	});

	it('signals unavailable when a probe cannot reach the backend', async () => {
		let completed = false;
		let unavailable = false;
		runAuthSessionSideEffects({
			plan: {
				userId: 'user-1',
				shouldFetchRoleAndTeacher: true,
				shouldClearRoleOnLogout: false,
			},
			fetchRole: async () => ({ message: 'Failed to fetch' }),
			fetchTeacher: async () => null,
			clearRoleState: () => {},
			onLoadingComplete: () => {
				completed = true;
			},
			onBackendUnavailable: () => {
				unavailable = true;
			},
			onSessionExpired: () => {},
		});
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		expect(unavailable).toBe(true);
		expect(completed).toBe(false);
	});

	it('signals session-expired when a probe returns a JWT error', async () => {
		let completed = false;
		let expired = false;
		runAuthSessionSideEffects({
			plan: {
				userId: 'user-1',
				shouldFetchRoleAndTeacher: true,
				shouldClearRoleOnLogout: false,
			},
			fetchRole: async () => ({ message: 'JWT expired' }),
			fetchTeacher: async () => null,
			clearRoleState: () => {},
			onLoadingComplete: () => {
				completed = true;
			},
			onBackendUnavailable: () => {},
			onSessionExpired: () => {
				expired = true;
			},
		});
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		expect(expired).toBe(true);
		expect(completed).toBe(false);
	});

	it('signals unavailable when a probe throws', async () => {
		let completed = false;
		let unavailable = false;
		runAuthSessionSideEffects({
			plan: {
				userId: 'user-1',
				shouldFetchRoleAndTeacher: true,
				shouldClearRoleOnLogout: false,
			},
			fetchRole: async () => {
				throw new Error('network down');
			},
			fetchTeacher: async () => null,
			clearRoleState: () => {},
			onLoadingComplete: () => {
				completed = true;
			},
			onBackendUnavailable: () => {
				unavailable = true;
			},
			onSessionExpired: () => {},
		});
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 0);
		});
		expect(unavailable).toBe(true);
		expect(completed).toBe(false);
	});

	it('clears role state on logout', () => {
		let cleared = false;
		let completed = false;
		runAuthSessionSideEffects({
			plan: {
				userId: null,
				shouldFetchRoleAndTeacher: false,
				shouldClearRoleOnLogout: true,
			},
			fetchRole: async () => null,
			fetchTeacher: async () => null,
			clearRoleState: () => {
				cleared = true;
			},
			onLoadingComplete: () => {
				completed = true;
			},
			onBackendUnavailable: () => {},
			onSessionExpired: () => {},
		});
		expect(cleared).toBe(true);
		expect(completed).toBe(true);
	});
});

describe('resolveAuthRoleFlags', () => {
	it('marks site admin as privileged without teacher flag', () => {
		expect(resolveAuthRoleFlags('site_admin', null)).toEqual({
			isAdmin: false,
			isSiteAdmin: true,
			isStaff: false,
			isTeacher: false,
			isPrivileged: true,
		});
	});

	it('marks teacher when teacher user id is present', () => {
		expect(resolveAuthRoleFlags(null, 'teacher-1')).toEqual({
			isAdmin: false,
			isSiteAdmin: false,
			isStaff: false,
			isTeacher: true,
			isPrivileged: false,
		});
	});

	it('marks admin as privileged', () => {
		expect(resolveAuthRoleFlags('admin', null).isPrivileged).toBe(true);
		expect(resolveAuthRoleFlags('admin', null).isAdmin).toBe(true);
	});
});
