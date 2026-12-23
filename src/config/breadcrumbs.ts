/**
 * Central breadcrumb configuration per route.
 * Uses NAV_LABELS for all labels (DRY with sidebar etc.).
 * For routes with dynamic segments (e.g. /teachers/:id) only the base items
 * are defined here; the page adds the last item via setBreadcrumbSuffix().
 */

import { isStudentDetailPath } from '@/lib/students/studentRouteHelpers';
import { NAV_LABELS } from './nav-items';

export interface BreadcrumbItem {
	label: string;
	href?: string;
}

type PathPattern = string | RegExp;

interface RouteBreadcrumb {
	pattern: PathPattern;
	items: BreadcrumbItem[];
}

/** Order matters: more specific routes first (e.g. /teachers/my-statistics before /teachers/:id). */
const ROUTE_BREADCRUMBS: RouteBreadcrumb[] = [
	{ pattern: '/', items: [] },
	{ pattern: '/agenda', items: [{ label: NAV_LABELS.agenda, href: '/agenda' }] },
	// /users/:userId(/:tab) – base only; page adds user name via suffix
	{
		pattern: /^\/users\/[^/]+(?:\/[^/]+)?$/,
		items: [{ label: NAV_LABELS.users, href: '/users' }],
	},
	{ pattern: '/users', items: [{ label: NAV_LABELS.users, href: '/users' }] },
	{
		pattern: '/lesson-types/new',
		items: [
			{ label: NAV_LABELS.lessonTypes, href: '/lesson-types' },
			{ label: 'Nieuw lestype', href: '/lesson-types/new' },
		],
	},
	// /lesson-types/:id(/:tab) – base only; page adds lesson type name via suffix
	{
		pattern: /^\/lesson-types\/[^/]+(?:\/[^/]+)?$/,
		items: [{ label: NAV_LABELS.lessonTypes, href: '/lesson-types' }],
	},
	{ pattern: '/lesson-types', items: [{ label: NAV_LABELS.lessonTypes, href: '/lesson-types' }] },
	{
		pattern: '/lesson-forms/new',
		items: [
			{ label: NAV_LABELS.lessonForms, href: '/lesson-forms' },
			{ label: 'Nieuwe lesvorm', href: '/lesson-forms/new' },
		],
	},
	{
		pattern: /^\/lesson-forms\/[^/]+(?:\/[^/]+)?$/,
		items: [{ label: NAV_LABELS.lessonForms, href: '/lesson-forms' }],
	},
	{ pattern: '/lesson-forms', items: [{ label: NAV_LABELS.lessonForms, href: '/lesson-forms' }] },
	{
		pattern: '/rooms/new',
		items: [
			{ label: NAV_LABELS.rooms, href: '/rooms' },
			{ label: 'Nieuw lokaal', href: '/rooms/new' },
		],
	},
	{
		pattern: /^\/rooms\/[^/]+$/,
		items: [{ label: NAV_LABELS.rooms, href: '/rooms' }],
	},
	{ pattern: '/rooms', items: [{ label: NAV_LABELS.rooms, href: '/rooms' }] },
	{ pattern: '/agreements', items: [{ label: NAV_LABELS.agreements, href: '/agreements' }] },
	{
		pattern: '/agreements/new',
		items: [
			{ label: NAV_LABELS.agreements, href: '/agreements' },
			{ label: 'Nieuwe overeenkomst', href: '/agreements/new' },
		],
	},
	{
		pattern: /^\/mandates(?:\/[^/]+)?$/,
		items: [{ label: NAV_LABELS.mandates, href: '/mandates' }],
	},
	{ pattern: '/projects', items: [{ label: NAV_LABELS.projects, href: '/projects' }] },
	{
		pattern: '/lesson-groups/new',
		items: [
			{ label: NAV_LABELS.lessonGroups, href: '/lesson-groups' },
			{ label: 'Nieuwe klas', href: '/lesson-groups/new' },
		],
	},
	// /lesson-groups/:id – base only; page adds class name via suffix
	{
		pattern: /^\/lesson-groups\/[^/]+$/,
		items: [{ label: NAV_LABELS.lessonGroups, href: '/lesson-groups' }],
	},
	{ pattern: '/lesson-groups', items: [{ label: NAV_LABELS.lessonGroups, href: '/lesson-groups' }] },
	{ pattern: '/signup-requests', items: [{ label: NAV_LABELS.signupRequests, href: '/signup-requests' }] },
	{ pattern: '/trial-lessons', items: [{ label: NAV_LABELS.trialLessons, href: '/trial-lessons' }] },
	{ pattern: '/my-trial', items: [{ label: NAV_LABELS.myTrial, href: '/my-trial' }] },
	{
		pattern: /^\/agreements\/[^/]+(?:\/(?:edit|overview|stripe|manage))?$/,
		items: [{ label: NAV_LABELS.agreements, href: '/agreements' }],
	},
	{
		pattern: '/account/personal',
		items: [
			{ label: NAV_LABELS.myAccount, href: '/account/personal' },
			{ label: NAV_LABELS.accountPersonal, href: '/account/personal' },
		],
	},
	{
		pattern: '/account/address',
		items: [
			{ label: NAV_LABELS.myAccount, href: '/account/personal' },
			{ label: NAV_LABELS.accountAddress, href: '/account/address' },
		],
	},
	{
		pattern: '/account/parent',
		items: [
			{ label: NAV_LABELS.myAccount, href: '/account/personal' },
			{ label: NAV_LABELS.accountParent, href: '/account/parent' },
		],
	},
	{
		pattern: '/account/appearance',
		items: [
			{ label: NAV_LABELS.myAccount, href: '/account/personal' },
			{ label: NAV_LABELS.accountAppearance, href: '/account/appearance' },
		],
	},
	{
		pattern: '/account/security',
		items: [
			{ label: NAV_LABELS.myAccount, href: '/account/personal' },
			{ label: NAV_LABELS.accountSecurity, href: '/account/security' },
		],
	},
	{
		pattern: '/account/danger',
		items: [
			{ label: NAV_LABELS.myAccount, href: '/account/personal' },
			{ label: NAV_LABELS.accountDanger, href: '/account/danger' },
		],
	},
	{
		pattern: '/announcements',
		items: [{ label: NAV_LABELS.announcements, href: '/announcements' }],
	},
	{
		pattern: /^\/settings(?:\/[^/]+)?$/,
		items: [{ label: NAV_LABELS.settings, href: '/settings' }],
	},
	{
		pattern: '/teachers/my-statistics',
		items: [
			{ label: NAV_LABELS.teachers, href: '/teachers' },
			{ label: NAV_LABELS.myStatistics, href: '/teachers/my-statistics' },
		],
	},
	// /teachers and /teachers/availability (tabs); /teachers/:id(/:tab) adds suffix
	{
		pattern: /^\/teachers(?:\/availability)?$/,
		items: [{ label: NAV_LABELS.teachers, href: '/teachers' }],
	},
	{
		pattern: /^\/teachers\/[^/]+(?:\/[^/]+)?$/,
		items: [{ label: NAV_LABELS.teachers, href: '/teachers' }],
	},
	{ pattern: '/students', items: [{ label: NAV_LABELS.students, href: '/students' }] },
	{ pattern: '/reports', items: [{ label: NAV_LABELS.reports, href: '/reports' }] },
	{ pattern: '/manual', items: [{ label: NAV_LABELS.manual, href: '/manual' }] },
];

interface BreadcrumbAccess {
	isPrivileged: boolean;
}

function resolveStudentsOverviewBreadcrumb(isPrivileged: boolean): BreadcrumbItem {
	if (isPrivileged) {
		return { label: NAV_LABELS.students, href: '/students' };
	}
	return { label: NAV_LABELS.myStudents, href: '/students/my-students' };
}

/** Role-aware crumbs for teacher vs privileged student list routes. */
function resolveStudentsRouteBreadcrumb(pathname: string, isPrivileged: boolean): BreadcrumbItem[] | null {
	if (pathname === '/students/my-students') {
		const overview = resolveStudentsOverviewBreadcrumb(isPrivileged);
		if (isPrivileged) {
			return [overview, { label: NAV_LABELS.myStudents, href: '/students/my-students' }];
		}
		return [{ label: NAV_LABELS.myStudents, href: '/students/my-students' }];
	}
	if (isStudentDetailPath(pathname)) {
		return [resolveStudentsOverviewBreadcrumb(isPrivileged)];
	}
	return null;
}

/** Self-service teacher routes: skip Teachers parent crumb for non-admins (they cannot open /teachers). */
function resolveTeacherSelfRouteBreadcrumb(pathname: string, isPrivileged: boolean): BreadcrumbItem[] | null {
	if (pathname === '/teachers/my-lesson-types') {
		if (isPrivileged) {
			return [
				{ label: NAV_LABELS.teachers, href: '/teachers' },
				{ label: NAV_LABELS.myLessonTypes, href: '/teachers/my-lesson-types' },
			];
		}
		return [{ label: NAV_LABELS.myLessonTypes, href: '/teachers/my-lesson-types' }];
	}
	if (pathname === '/teachers/my-availability') {
		if (isPrivileged) {
			return [
				{ label: NAV_LABELS.teachers, href: '/teachers' },
				{ label: NAV_LABELS.myAvailability, href: '/teachers/my-availability' },
			];
		}
		return [{ label: NAV_LABELS.myAvailability, href: '/teachers/my-availability' }];
	}
	return null;
}

function matchesPattern(pathname: string, pattern: PathPattern): boolean {
	if (typeof pattern === 'string') {
		return pathname === pattern;
	}
	return pattern.test(pathname);
}

/**
 * Returns the base breadcrumb items for the given path.
 * For routes with a dynamic title (e.g. teacher name) the page adds
 * extra items via useBreadcrumb().setBreadcrumbSuffix().
 */
export function getBaseBreadcrumb(pathname: string, access: BreadcrumbAccess): BreadcrumbItem[] {
	const studentsCrumb = resolveStudentsRouteBreadcrumb(pathname, access.isPrivileged);
	if (studentsCrumb) return studentsCrumb;

	const teacherSelfCrumb = resolveTeacherSelfRouteBreadcrumb(pathname, access.isPrivileged);
	if (teacherSelfCrumb) return teacherSelfCrumb;

	for (const { pattern, items } of ROUTE_BREADCRUMBS) {
		if (matchesPattern(pathname, pattern)) {
			return [...items];
		}
	}
	return [];
}
