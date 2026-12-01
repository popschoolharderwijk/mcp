import {
	isOwnProfileBasePath,
	OWN_PROFILE_BASE_PATH,
	resolvePersonDetailIncludeDanger,
} from '@/lib/profile/personDetailTabsHelpers';

export type StudentDetailTabId = 'profile' | 'address' | 'parent' | 'agreements' | 'signups' | 'agenda' | 'danger';

const STUDENT_DETAIL_TABS = new Set<StudentDetailTabId>([
	'profile',
	'address',
	'parent',
	'agreements',
	'signups',
	'agenda',
	'danger',
]);

const PERSONAL_DATA_STUDENT_TABS = new Set<StudentDetailTabId>(['profile', 'address', 'parent']);

export function isStudentDetailTabId(value: string): value is StudentDetailTabId {
	return STUDENT_DETAIL_TABS.has(value as StudentDetailTabId);
}

function resolveStudentDetailTabsDefaultValue(canViewPersonalData: boolean): StudentDetailTabId {
	return canViewPersonalData ? 'profile' : 'agreements';
}

export function parseStudentDetailTab(
	tab: string | undefined,
	canViewPersonalData: boolean,
	options?: { includeAgenda?: boolean; includeDanger?: boolean },
): StudentDetailTabId {
	const includeAgenda = options?.includeAgenda ?? true;
	const includeDanger = options?.includeDanger ?? false;
	const defaultTab = resolveStudentDetailTabsDefaultValue(canViewPersonalData);
	if (!tab || !isStudentDetailTabId(tab)) return defaultTab;
	if (!canViewPersonalData && PERSONAL_DATA_STUDENT_TABS.has(tab)) return defaultTab;
	if (!includeAgenda && tab === 'agenda') return defaultTab;
	if (!includeDanger && tab === 'danger') return defaultTab;
	return tab;
}

export function resolveStudentDetailBasePath(userId: string, selfProfile: boolean): string {
	return selfProfile ? OWN_PROFILE_BASE_PATH : `/students/${userId}`;
}

function resolveStudentDetailIncludeAgenda(basePath: string): boolean {
	return !isOwnProfileBasePath(basePath);
}

export function resolveStudentDetailTabRoute(basePath: string, tab: StudentDetailTabId): string {
	if (isOwnProfileBasePath(basePath) && tab === 'profile') {
		return OWN_PROFILE_BASE_PATH;
	}
	return `${basePath}/${tab}`;
}

/** When the URL tab is missing, invalid, or not allowed, return the canonical path to redirect to. */
export function resolveStudentDetailTabRedirect(
	basePath: string,
	tabParam: string | undefined,
	canViewPersonalData: boolean,
	includeDanger = false,
): string | null {
	const includeAgenda = resolveStudentDetailIncludeAgenda(basePath);
	const resolved = parseStudentDetailTab(tabParam, canViewPersonalData, { includeAgenda, includeDanger });
	const canonical = resolveStudentDetailTabRoute(basePath, resolved);
	const current = tabParam === undefined ? basePath : `${basePath}/${tabParam}`;
	if (current === canonical) return null;
	return canonical;
}

export function buildStudentDetailPath(userId: string, tab: StudentDetailTabId = 'profile'): string {
	return resolveStudentDetailTabRoute(`/students/${userId}`, tab);
}

/** Resolve URL tab state after auth is ready; nulls while auth is still loading. */
export function resolveStudentDetailTabState(args: {
	userId: string | undefined;
	basePath: string | undefined;
	tabParam: string | undefined;
	authLoading: boolean;
	canViewPersonalData: boolean;
	includeDanger?: boolean;
}): { activeTab: StudentDetailTabId | null; tabRedirectTo: string | null } {
	if (!args.userId || !args.basePath || args.authLoading) {
		return { activeTab: null, tabRedirectTo: null };
	}
	const includeAgenda = resolveStudentDetailIncludeAgenda(args.basePath);
	const includeDanger = args.includeDanger ?? false;
	return {
		activeTab: parseStudentDetailTab(args.tabParam, args.canViewPersonalData, { includeAgenda, includeDanger }),
		tabRedirectTo: resolveStudentDetailTabRedirect(
			args.basePath,
			args.tabParam,
			args.canViewPersonalData,
			includeDanger,
		),
	};
}

export function resolveStudentDetailAccess(params: {
	isPrivileged: boolean;
	isTeacher: boolean;
	viewerUserId: string | null | undefined;
	targetUserId: string | null | undefined;
}): {
	canView: boolean;
	canEditAgenda: boolean;
	canViewPersonalData: boolean;
	canManagePersonalData: boolean;
	isSelf: boolean;
} {
	const isSelf = Boolean(params.viewerUserId && params.targetUserId && params.viewerUserId === params.targetUserId);
	const canView = params.isPrivileged || params.isTeacher || isSelf;
	return {
		canView,
		canEditAgenda: params.isPrivileged,
		canViewPersonalData: canView,
		canManagePersonalData: params.isPrivileged || isSelf,
		isSelf,
	};
}

export function resolveStudentDetailRouteState(params: {
	routeUserId: string | undefined;
	viewerUserId: string | undefined;
	isPrivileged: boolean;
	isTeacher: boolean;
	isAdmin: boolean;
	isSiteAdmin: boolean;
	tabParam: string | undefined;
	authLoading: boolean;
}): {
	userId: string | undefined;
	basePath: string | undefined;
	includeAgenda: boolean;
	includeDanger: boolean;
	access: ReturnType<typeof resolveStudentDetailAccess>;
	activeTab: StudentDetailTabId | null;
	tabRedirectTo: string | null;
} {
	const selfProfile = !params.routeUserId;
	const userId = params.routeUserId ?? params.viewerUserId;
	const basePath = userId ? resolveStudentDetailBasePath(userId, selfProfile) : undefined;
	const includeAgenda = basePath ? resolveStudentDetailIncludeAgenda(basePath) : true;
	const access = resolveStudentDetailAccess({
		isPrivileged: params.isPrivileged,
		isTeacher: params.isTeacher,
		viewerUserId: params.viewerUserId,
		targetUserId: userId,
	});
	const includeDanger = resolvePersonDetailIncludeDanger({
		isPeek: false,
		isOwnProfile: basePath ? isOwnProfileBasePath(basePath) : true,
		canManageDelete: params.isAdmin || params.isSiteAdmin,
		isSelf: access.isSelf,
	});
	const tabState = resolveStudentDetailTabState({
		userId,
		basePath,
		tabParam: params.tabParam,
		authLoading: params.authLoading,
		canViewPersonalData: access.canViewPersonalData,
		includeDanger,
	});
	return {
		userId,
		basePath,
		includeAgenda,
		includeDanger,
		access,
		activeTab: tabState.activeTab,
		tabRedirectTo: tabState.tabRedirectTo,
	};
}
