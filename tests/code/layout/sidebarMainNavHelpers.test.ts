import { describe, expect, it } from 'bun:test';
import { buildSidebarMainNavItems } from '../../../src/components/layout/sidebarMainNavHelpers';
import { NAV_ICONS, NAV_LABELS } from '../../../src/config/nav-items';
import type { SidebarNavVisibilityState } from '../../../src/hooks/sidebarNavVisibilityHelpers';

describe('buildSidebarMainNavItems', () => {
	const baseVisibility: SidebarNavVisibilityState = {
		isStudent: true,
		isTeacher: false,
		showMyTrialNav: false,
		showTeachersNav: false,
		showStudentsNav: false,
		showReportsNav: false,
		showProjectsNav: false,
		showAdminNav: false,
	};

	it('includes my-trial when showMyTrialNav is true', () => {
		const items = buildSidebarMainNavItems({ ...baseVisibility, showMyTrialNav: true });
		expect(items.map((item) => item.key)).toEqual(['dashboard', 'agenda', 'profile', 'my-trial']);
	});

	it('omits my-trial when showMyTrialNav is false', () => {
		const items = buildSidebarMainNavItems(baseVisibility);
		expect(items.map((item) => item.key)).toEqual(['dashboard', 'agenda', 'profile']);
	});

	it('puts agenda above profile for everyone', () => {
		const items = buildSidebarMainNavItems({ ...baseVisibility, showAdminNav: true });
		expect(items.map((item) => item.key).slice(0, 3)).toEqual(['dashboard', 'agenda', 'profile']);
		expect(items.find((item) => item.key === 'profile')?.href).toBe('/profile');
	});

	it('includes teacher my-students and trial lessons for teachers without admin nav', () => {
		const items = buildSidebarMainNavItems({
			...baseVisibility,
			isStudent: false,
			isTeacher: true,
			showReportsNav: true,
		});
		expect(items.map((item) => item.key)).toEqual([
			'dashboard',
			'agenda',
			'profile',
			'my-students',
			'trial-lessons',
			'reports',
		]);
	});

	it('includes admin operational items when admin nav is visible', () => {
		const items = buildSidebarMainNavItems({
			...baseVisibility,
			isStudent: false,
			showAdminNav: true,
		});
		expect(items.map((item) => item.href)).toEqual([
			'/',
			'/agenda',
			'/profile',
			'/agreements',
			'/lesson-groups',
			'/signup-requests',
			'/trial-lessons',
		]);
	});

	it('does not duplicate trial-lessons for teachers who already have admin nav', () => {
		const items = buildSidebarMainNavItems({
			...baseVisibility,
			isStudent: false,
			isTeacher: true,
			showAdminNav: true,
		});
		expect(items.filter((item) => item.href === '/trial-lessons')).toHaveLength(1);
	});

	it('nests availability under teachers when teacher nav is visible', () => {
		const items = buildSidebarMainNavItems({ ...baseVisibility, showTeachersNav: true });
		expect(items.find((item) => item.key === 'teachers')).toEqual({
			key: 'teachers',
			href: '/teachers',
			label: NAV_LABELS.teachers,
			icon: NAV_ICONS.teachers,
			children: [
				{
					key: '/teachers/availability',
					href: '/teachers/availability',
					label: NAV_LABELS.availability,
					icon: NAV_ICONS.availability,
				},
			],
		});
	});
});
