import { adminOperationalNavItems } from '@/components/layout/sidebar-config';
import { NAV_ICONS, NAV_LABELS } from '@/config/nav-items';
import type { SidebarNavVisibilityState } from '@/hooks/sidebarNavVisibilityHelpers';

export const ADMIN_SECTION_KEY = 'admin-section';
export const ADMINISTRATION_SECTION_KEY = 'administration-section';

export interface SidebarNavLinkConfig {
	key: string;
	href: string;
	label: string;
	icon: typeof NAV_ICONS.dashboard;
}

export interface SidebarNavItemConfig {
	key: string;
	href?: string;
	label: string;
	icon: typeof NAV_ICONS.dashboard;
	children?: SidebarNavLinkConfig[];
}

function toSidebarNavLinks(
	items: readonly { href: string; label: string; icon: typeof NAV_ICONS.dashboard }[],
): SidebarNavLinkConfig[] {
	return items.map((item) => ({
		key: item.href,
		href: item.href,
		label: item.label,
		icon: item.icon,
	}));
}

export function buildSidebarMainNavItems(visibility: SidebarNavVisibilityState): SidebarNavItemConfig[] {
	const items: SidebarNavItemConfig[] = [];

	items.push({ key: 'dashboard', href: '/', label: NAV_LABELS.dashboard, icon: NAV_ICONS.dashboard });
	items.push({ key: 'agenda', href: '/agenda', label: NAV_LABELS.agenda, icon: NAV_ICONS.agenda });
	items.push({ key: 'profile', href: '/profile', label: NAV_LABELS.myProfile, icon: NAV_ICONS.myProfile });

	if (visibility.showTeachersNav) {
		items.push({
			key: 'teachers',
			href: '/teachers',
			label: NAV_LABELS.teachers,
			icon: NAV_ICONS.teachers,
		});
	}

	if (visibility.isTeacher && !visibility.showTeachersNav) {
		items.push({
			key: 'my-students',
			href: '/students/my-students',
			label: NAV_LABELS.myStudents,
			icon: NAV_ICONS.myStudents,
		});
	}

	if (visibility.showStudentsNav) {
		items.push({ key: 'students', href: '/students', label: NAV_LABELS.students, icon: NAV_ICONS.students });
	}

	items.push({
		key: 'agreements',
		href: '/agreements',
		label: NAV_LABELS.agreements,
		icon: NAV_ICONS.agreements,
	});

	if (visibility.showMyTrialNav) {
		items.push({ key: 'my-trial', href: '/my-trial', label: NAV_LABELS.myTrial, icon: NAV_ICONS.myTrial });
	}

	if (visibility.isTeacher && !visibility.showAdminNav) {
		items.push({
			key: 'trial-lessons',
			href: '/trial-lessons',
			label: NAV_LABELS.trialLessons,
			icon: NAV_ICONS.trialLessons,
		});
	}

	if (visibility.showReportsNav) {
		items.push({ key: 'reports', href: '/reports', label: NAV_LABELS.reports, icon: NAV_ICONS.reports });
	}

	if (visibility.showProjectsNav) {
		items.push({ key: 'projects', href: '/projects', label: NAV_LABELS.projects, icon: NAV_ICONS.projects });
	}

	if (visibility.showAdminNav) {
		items.push(...toSidebarNavLinks(adminOperationalNavItems));
	}

	return items;
}
