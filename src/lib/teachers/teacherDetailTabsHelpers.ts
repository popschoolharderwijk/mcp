import {
	buildPersonDetailPath,
	type PersonDetailTabId,
	parsePersonDetailTab,
	resolvePersonDetailIncludeDanger,
	resolvePersonDetailTabRedirect,
	resolvePersonDetailTabRoute,
} from '@/lib/profile/personDetailTabsHelpers';
import { resolveTargetTeacherUserId } from '@/lib/teachers/teacherDetailHelpers';

/** Base path for a teacher detail page (`/teachers/:id`). */
export function resolveTeacherDetailBasePath(routeId: string | undefined): string {
	return routeId ? `/teachers/${routeId}` : '';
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
	if (!basePath) return null;
	return resolvePersonDetailTabRedirect(basePath, tabParam, {
		includeAgenda: true,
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
	const targetTeacherUserId = resolveTargetTeacherUserId({
		routeId: params.routeId,
		isTeacher: params.isTeacher,
		teacherUserId: params.teacherUserId,
		authLoading: params.authLoading,
	});
	const includeDanger = resolvePersonDetailIncludeDanger({
		isPeek: false,
		canManageDelete: params.isAdmin || params.isSiteAdmin,
		isSelf: Boolean(targetTeacherUserId && params.teacherUserId === targetTeacherUserId),
	});
	return {
		basePath,
		includeAgenda: true,
		includeDanger,
		activeTab: parsePersonDetailTab(params.tabParam, {
			includeAgenda: true,
			includeDanger,
			includeTeacherTabs: true,
		}),
		tabRedirectTo: resolveTeacherDetailTabRedirect(basePath, params.tabParam, includeDanger),
		targetTeacherUserId,
	};
}
