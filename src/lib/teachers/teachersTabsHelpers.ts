import { NAV_LABELS } from '@/config/nav-items';

export type TeachersTabId = 'overview' | 'availability';

const TEACHERS_TABS = new Set<TeachersTabId>(['overview', 'availability']);

const DEFAULT_TEACHERS_TAB: TeachersTabId = 'overview';

export const TEACHERS_TAB_ITEMS: { value: TeachersTabId; label: string }[] = [
	{ value: 'overview', label: 'Overzicht' },
	{ value: 'availability', label: NAV_LABELS.availability },
];

export function isTeachersTabId(value: string): value is TeachersTabId {
	return TEACHERS_TABS.has(value as TeachersTabId);
}

export function parseTeachersTabFromPath(pathname: string): TeachersTabId {
	if (pathname === '/teachers/availability') return 'availability';
	return DEFAULT_TEACHERS_TAB;
}

export function resolveTeachersTabRoute(tab: TeachersTabId): string {
	if (tab === 'availability') return '/teachers/availability';
	return '/teachers';
}

export type TeachersPageAccess = { kind: 'auth-loading' } | { kind: 'forbidden' } | { kind: 'ok'; showTabs: boolean };

/**
 * Overview is admin/site-admin; availability overview is any privileged role.
 * Tabs only when the user can open both (admin/site-admin).
 */
export function resolveTeachersPageAccess(
	authLoading: boolean,
	canManageTeachers: boolean,
	canViewAvailability: boolean,
	tab: TeachersTabId,
): TeachersPageAccess {
	if (authLoading) return { kind: 'auth-loading' };
	if (tab === 'overview' && !canManageTeachers) return { kind: 'forbidden' };
	if (tab === 'availability' && !canViewAvailability) return { kind: 'forbidden' };
	return { kind: 'ok', showTabs: canManageTeachers };
}
