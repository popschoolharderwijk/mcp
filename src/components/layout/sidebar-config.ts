import { NAV_ICONS, NAV_LABELS } from '@/config/nav-items';
import { isStudentDetailPath } from '@/lib/students/studentRouteHelpers';

export const NAV_GAP = '0.375rem';

export const adminOperationalNavItems = [
	{ href: '/agreements', label: NAV_LABELS.agreements, icon: NAV_ICONS.agreements },
	{ href: '/lesson-groups', label: NAV_LABELS.lessonGroups, icon: NAV_ICONS.lessonGroups },
	{ href: '/signup-requests', label: NAV_LABELS.signupRequests, icon: NAV_ICONS.signupRequests },
	{ href: '/trial-lessons', label: NAV_LABELS.trialLessons, icon: NAV_ICONS.trialLessons },
];

export const administrationNavItems = [{ href: '/mandates', label: NAV_LABELS.mandates, icon: NAV_ICONS.mandates }];

export const adminNavItems = [
	{ href: '/users', label: NAV_LABELS.users, icon: NAV_ICONS.users },
	{ href: '/lesson-types', label: NAV_LABELS.lessonTypes, icon: NAV_ICONS.lessonTypes },
	{ href: '/rooms', label: NAV_LABELS.rooms, icon: NAV_ICONS.rooms },
	// { href: '/announcements', label: NAV_LABELS.announcements, icon: NAV_ICONS.announcements },
	{ href: '/manual', label: NAV_LABELS.manual, icon: NAV_ICONS.manual },
	{ href: '/settings', label: NAV_LABELS.settings, icon: NAV_ICONS.settings },
];

export const adminHrefs = adminNavItems.map((item) => item.href);
export const administrationHrefs = administrationNavItems.map((item) => item.href);

export const teacherChildNavItems = [
	{ href: '/teachers/availability', label: NAV_LABELS.availability, icon: NAV_ICONS.availability },
];

export function isPathInGroup(pathname: string, hrefs: readonly string[]): boolean {
	return hrefs.some((href) => pathname === href || pathname.startsWith(`${href}/`));
}

/** A parent is selected only on its own page, never when an explicit child route is active. */
export function isSidebarParentActive(
	pathname: string,
	href: string | undefined,
	childHrefs: readonly string[] = [],
): boolean {
	if (!href || isPathInGroup(pathname, childHrefs)) return false;
	if (href === '/') return pathname === '/';
	if (isPathInGroup(pathname, [href])) return true;
	// Teacher "Mijn leerlingen" lists at /students/my-students; details live at /students/:userId.
	if (href === '/students/my-students') return isStudentDetailPath(pathname);
	return false;
}

export function sidebarNavItemStateClass(isActive: boolean): string {
	return isActive
		? 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90'
		: 'text-sidebar-foreground hover:bg-accent hover:text-accent-foreground';
}

/** Toggle-only parents always flip; linked parents toggle only when already on that page. */
export function nextSidebarGroupOpen(pathname: string, href: string | undefined, currentlyOpen: boolean): boolean {
	if (!href || pathname === href) return !currentlyOpen;
	return true;
}
