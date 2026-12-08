import {
	buildPersonDetailPath,
	isOwnProfileBasePath,
	OWN_PROFILE_BASE_PATH,
	type PersonDetailTabId,
	parsePersonDetailTab,
	resolvePersonDetailIncludeDanger,
	resolvePersonDetailTabRedirect,
	resolvePersonDetailTabRoute,
} from '@/lib/profile/personDetailTabsHelpers';
import { resolveTargetTeacherUserId } from '@/lib/teachers/teacherDetailHelpers';

/** Base path for a teacher detail page (`/teachers/:id` or own profile at `/profile`). */
export function resolveTeacherDetailBasePath(routeId: string | undefined): string {
	return routeId ? `/teachers/${routeId}` : OWN_PROFILE_BASE_PATH;
}

function resolveTeacherDetailIncludeAgenda(basePath: string): boolean {
	return !isOwnProfileBasePath(basePath);
}

export function resolveTeacherDetailTabRoute(basePath: string, tab: PersonDetailTabId): string {
	return resolvePersonDetailTabRoute(basePath, tab);
}

/** When the URL tab is missing or invalid, return the canonical path to redirect to. */
export function resolveTeacherDetailTabRedirect(
	basePath: string,
	tabParam: string | undefined,
	includeDanger = false,
): string | null {
	return resolvePersonDetailTabRedirect(basePath, tabParam, {
		includeAgenda: resolveTeacherDetailIncludeAgenda(basePath),
		includeDanger,
		includeTeacherTabs: true,
	});
}

export function buildTeacherDetailPath(
	teacherUserId: string,
	tab: PersonDetailTabId = parsePersonDetailTab(undefined),
): string {
	return buildPersonDetailPath(`/teachers/${teacherUserId}`, tab);
}

export function resolveTeacherDetailRouteState(params: {
	routeId: string | undefined;
	tabParam: string | undefined;
	authLoading: boolean;
	isTeacher: boolean;
	teacherUserId: string | null | undefined;
	isAdmin: boolean;
	isSiteAdmin: boolean;
}): {
	basePath: string;
	includeAgenda: boolean;
	includeDanger: boolean;
	activeTab: PersonDetailTabId;
	tabRedirectTo: string | null;
	targetTeacherUserId: string | null;
} {
	const basePath = resolveTeacherDetailBasePath(params.routeId);
	const includeAgenda = resolveTeacherDetailIncludeAgenda(basePath);
	const targetTeacherUserId = resolveTargetTeacherUserId({
		routeId: params.routeId,
		isTeacher: params.isTeacher,
		teacherUserId: params.teacherUserId,
		authLoading: params.authLoading,
	});
	const includeDanger = resolvePersonDetailIncludeDanger({
		isPeek: false,
		isOwnProfile: isOwnProfileBasePath(basePath),
		canManageDelete: params.isAdmin || params.isSiteAdmin,
		isSelf: Boolean(targetTeacherUserId && params.teacherUserId === targetTeacherUserId),
	});
	return {
		basePath,
		includeAgenda,
		includeDanger,
		activeTab: parsePersonDetailTab(params.tabParam, {
			includeAgenda,
			includeDanger,
			includeTeacherTabs: true,
		}),
		tabRedirectTo: params.authLoading
			? null
			: resolveTeacherDetailTabRedirect(basePath, params.tabParam, includeDanger),
		targetTeacherUserId,
	};
}
