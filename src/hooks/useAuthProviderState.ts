import type { Session, User } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
	AUTH_BOOTSTRAP_TIMEOUT_MS,
	AUTH_SESSION_REVALIDATE_COOLDOWN_MS,
	type AuthBackendProbeError,
	type AuthBootstrapPlan,
	planAuthBootstrap,
	planAuthSessionApply,
	resolveAuthRoleFlags,
	resolveUserProbeOutcome,
	runAuthSessionSideEffects,
} from '@/lib/auth/authSessionHelpers';
import type { AppRole } from '@/lib/roles';

type AuthBootstrapHandlers = {
	markUnavailable: () => void;
	applySession: (session: Session | null, clearOnLogout: boolean) => void;
	clearLocalSession: () => Promise<void>;
	completeBootstrap: () => void;
};

type AuthProviderMutable = {
	bootstrapTimeout: ReturnType<typeof setTimeout> | null;
	bootstrapComplete: boolean;
	user: User | null;
	revalidateInFlight: Promise<void> | null;
	lastRevalidateAt: number;
	applySession: (session: Session | null, clearOnLogout: boolean) => void;
	markUnavailable: () => void;
	clearLocalSession: () => Promise<void>;
	completeLoading: () => void;
	clearBootstrapTimeout: () => void;
};

async function executeAuthBootstrapPlan(
	plan: AuthBootstrapPlan,
	cancelled: () => boolean,
	handlers: AuthBootstrapHandlers,
): Promise<void> {
	if (plan.kind === 'unavailable') {
		handlers.markUnavailable();
		handlers.completeBootstrap();
		return;
	}
	if (plan.kind === 'clear-local') {
		await handlers.clearLocalSession();
		if (cancelled()) return;
		handlers.applySession(null, true);
		handlers.completeBootstrap();
		return;
	}
	handlers.applySession(plan.session, plan.clearOnLogout);
	handlers.completeBootstrap();
}

async function loadAuthBootstrapProbe(): Promise<{
	session: Session | null;
	sessionError: AuthBackendProbeError;
	probedUser: User | null | undefined;
	userError: AuthBackendProbeError;
	userProbed: boolean;
}> {
	const sessionResult = await supabase.auth.getSession();
	const session = sessionResult.data.session;
	const sessionError = sessionResult.error;
	if (sessionError) {
		return {
			session,
			sessionError,
			probedUser: undefined,
			userError: null,
			userProbed: false,
		};
	}
	if (!session) {
		return {
			session: null,
			sessionError: null,
			probedUser: undefined,
			userError: null,
			userProbed: false,
		};
	}

	const userResult = await supabase.auth.getUser();
	return {
		session,
		sessionError: null,
		probedUser: userResult.data.user,
		userError: userResult.error,
		userProbed: true,
	};
}

async function bootstrapAuthSession(cancelled: () => boolean, handlers: AuthBootstrapHandlers): Promise<void> {
	try {
		const probe = await loadAuthBootstrapProbe();
		if (cancelled()) return;
		await executeAuthBootstrapPlan(planAuthBootstrap(probe), cancelled, handlers);
	} catch (error: unknown) {
		console.error('Error loading auth session:', error);
		if (!cancelled()) handlers.markUnavailable();
		handlers.completeBootstrap();
	}
}

async function runThrottledSessionRevalidation(mutable: AuthProviderMutable): Promise<void> {
	if (!mutable.user) return;
	const now = Date.now();
	if (now - mutable.lastRevalidateAt < AUTH_SESSION_REVALIDATE_COOLDOWN_MS) return;
	if (mutable.revalidateInFlight) {
		await mutable.revalidateInFlight;
		return;
	}

	mutable.lastRevalidateAt = now;
	const flight = (async () => {
		try {
			const {
				data: { user: probedUser },
				error,
			} = await supabase.auth.getUser();
			if (resolveUserProbeOutcome(probedUser, error) === 'clear') {
				await mutable.clearLocalSession();
			}
		} catch {
			// Transient failures during active use must not force logout.
		} finally {
			mutable.revalidateInFlight = null;
		}
	})();
	mutable.revalidateInFlight = flight;
	await flight;
}

function attachSessionRevalidationListeners(revalidateSession: () => void): () => void {
	const onFocus = () => {
		void revalidateSession();
	};
	const onVisibility = () => {
		if (document.visibilityState === 'visible') {
			void revalidateSession();
		}
	};
	window.addEventListener('focus', onFocus);
	document.addEventListener('visibilitychange', onVisibility);
	return () => {
		window.removeEventListener('focus', onFocus);
		document.removeEventListener('visibilitychange', onVisibility);
	};
}

export function useAuthProviderState() {
	const [user, setUser] = useState<User | null>(null);
	const [session, setSession] = useState<Session | null>(null);
	const [role, setRole] = useState<AppRole | null>(null);
	const [teacherUserId, setTeacherUserId] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [isUnavailable, setIsUnavailable] = useState(false);

	const mutableRef = useRef<AuthProviderMutable>({
		bootstrapTimeout: null,
		bootstrapComplete: false,
		user: null,
		revalidateInFlight: null,
		lastRevalidateAt: 0,
		applySession: () => {},
		markUnavailable: () => {},
		clearLocalSession: async () => {},
		completeLoading: () => {},
		clearBootstrapTimeout: () => {},
	});
	const mutable = mutableRef.current;
	mutable.user = user;

	const clearBootstrapTimeout = () => {
		if (mutable.bootstrapTimeout === null) return;
		clearTimeout(mutable.bootstrapTimeout);
		mutable.bootstrapTimeout = null;
	};

	const completeLoading = () => {
		clearBootstrapTimeout();
		setIsUnavailable(false);
		setIsLoading(false);
	};

	const markUnavailable = () => {
		clearBootstrapTimeout();
		setIsUnavailable(true);
		setIsLoading(false);
	};

	const fetchRole = async (userId: string): Promise<AuthBackendProbeError> => {
		// Zero rows is normal for teachers/students. Array `.limit(1)` avoids PostgREST singular HTTP 406.
		const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', userId).limit(1);

		if (error) {
			console.error('Error fetching user role:', error);
			setRole(null);
			return error;
		}
		setRole(data?.[0]?.role ?? null);
		return null;
	};

	const fetchTeacher = async (userId: string): Promise<AuthBackendProbeError> => {
		const { data, error } = await supabase.from('teachers').select('user_id').eq('user_id', userId).limit(1);

		if (error) {
			console.error('Error fetching teacher:', error);
			setTeacherUserId(null);
			return error;
		}
		setTeacherUserId(data?.[0]?.user_id ?? null);
		return null;
	};

	const refreshRole = async () => {
		if (!user) return;
		await Promise.all([fetchRole(user.id), fetchTeacher(user.id)]);
	};

	const clearLocalSession = async () => {
		await supabase.auth.signOut({ scope: 'local' });
	};

	const applySession = (nextSession: Session | null, clearOnLogout: boolean) => {
		if (nextSession) {
			mutable.lastRevalidateAt = Date.now();
		}
		setSession(nextSession);
		setUser(nextSession?.user ?? null);
		runAuthSessionSideEffects({
			plan: planAuthSessionApply(nextSession, clearOnLogout),
			fetchRole,
			fetchTeacher,
			clearRoleState: () => {
				setRole(null);
				setTeacherUserId(null);
			},
			onLoadingComplete: completeLoading,
			onBackendUnavailable: markUnavailable,
			onSessionExpired: () => {
				void clearLocalSession().then(() => {
					setSession(null);
					setUser(null);
					setRole(null);
					setTeacherUserId(null);
					completeLoading();
					mutable.bootstrapComplete = true;
				});
			},
		});
	};

	const revalidateSession = useCallback(async () => {
		await runThrottledSessionRevalidation(mutableRef.current);
	}, []);

	mutable.applySession = applySession;
	mutable.markUnavailable = markUnavailable;
	mutable.clearLocalSession = clearLocalSession;
	mutable.completeLoading = completeLoading;
	mutable.clearBootstrapTimeout = clearBootstrapTimeout;

	useEffect(() => {
		const state = mutableRef.current;
		state.bootstrapTimeout = setTimeout(() => state.markUnavailable(), AUTH_BOOTSTRAP_TIMEOUT_MS);
		state.bootstrapComplete = false;
		let cancelled = false;

		const {
			data: { subscription },
		} = supabase.auth.onAuthStateChange((_event, nextSession) => {
			if (!state.bootstrapComplete) return;
			state.applySession(nextSession, true);
		});

		void bootstrapAuthSession(() => cancelled, {
			markUnavailable: () => state.markUnavailable(),
			applySession: (nextSession, clearOnLogout) => state.applySession(nextSession, clearOnLogout),
			clearLocalSession: () => state.clearLocalSession(),
			completeBootstrap: () => {
				state.bootstrapComplete = true;
			},
		});

		return () => {
			cancelled = true;
			state.clearBootstrapTimeout();
			subscription.unsubscribe();
		};
	}, []);

	useEffect(
		() =>
			attachSessionRevalidationListeners(() => {
				void runThrottledSessionRevalidation(mutableRef.current);
			}),
		[],
	);

	const signOut = async () => {
		await supabase.auth.signOut();
	};

	return {
		isUnavailable,
		value: {
			user,
			session,
			role,
			isLoading,
			...resolveAuthRoleFlags(role, teacherUserId),
			teacherUserId,
			signOut,
			refreshRole,
			revalidateSession,
		},
	};
}
