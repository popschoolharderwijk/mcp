import type { Teacher } from '@/types/teachers';

type TeacherDetailPageGate = 'loading' | 'denied' | 'profile-loading' | 'ready';

type TeacherDetailScreen =
	| { kind: 'navigate'; to: string }
	| { kind: 'loading' }
	| { kind: 'ready'; targetTeacherUserId: string; teacherProfile: Teacher };

export function resolveTeacherDetailPageGate(params: {
	authLoading: boolean;
	targetTeacherUserId: string | null;
	canAccess: boolean;
	loading: boolean;
	hasProfile: boolean;
}): TeacherDetailPageGate {
	if (params.authLoading || !params.targetTeacherUserId) return 'loading';
	if (!params.canAccess) return 'denied';
	if (params.loading || !params.hasProfile) return 'profile-loading';
	return 'ready';
}

export function resolveTeacherDetailScreen(params: {
	tabRedirectTo: string | null;
	pageGate: TeacherDetailPageGate;
	targetTeacherUserId: string | null;
	teacherProfile: Teacher | null;
}): TeacherDetailScreen {
	if (params.pageGate === 'loading') return { kind: 'loading' };
	if (params.tabRedirectTo) return { kind: 'navigate', to: params.tabRedirectTo };
	if (params.pageGate === 'denied') return { kind: 'navigate', to: '/' };
	if (params.pageGate === 'profile-loading' || !params.targetTeacherUserId || !params.teacherProfile) {
		return { kind: 'loading' };
	}
	return {
		kind: 'ready',
		targetTeacherUserId: params.targetTeacherUserId,
		teacherProfile: params.teacherProfile,
	};
}
