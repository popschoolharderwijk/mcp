import { describe, expect, it } from 'bun:test';
import {
	buildTeacherDetailPath,
	resolveTeacherDetailBasePath,
	resolveTeacherDetailRouteState,
	resolveTeacherDetailTabRedirect,
	resolveTeacherDetailTabRoute,
} from '../../../src/lib/teachers/teacherDetailTabsHelpers';

describe('teacher detail tab routes', () => {
	it('builds paths for teacher id routes', () => {
		expect(resolveTeacherDetailBasePath('teacher-1')).toBe('/teachers/teacher-1');
		expect(resolveTeacherDetailBasePath(undefined)).toBe('');
		expect(resolveTeacherDetailTabRoute('/teachers/teacher-1', 'agenda')).toBe('/teachers/teacher-1/agenda');
		expect(buildTeacherDetailPath('teacher-1')).toBe('/teachers/teacher-1/profile');
		expect(buildTeacherDetailPath('teacher-1', 'address')).toBe('/teachers/teacher-1/address');
		expect(buildTeacherDetailPath('teacher-1', 'lesson-types')).toBe('/teachers/teacher-1/lesson-types');
		expect(buildTeacherDetailPath('teacher-1', 'agreements')).toBe('/teachers/teacher-1/agreements');
		expect(buildTeacherDetailPath('teacher-1', 'availability')).toBe('/teachers/teacher-1/availability');
	});

	it('redirects when the tab segment is missing or invalid', () => {
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', undefined)).toBe('/teachers/teacher-1/profile');
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'nope')).toBe('/teachers/teacher-1/profile');
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'profile')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'lesson-types')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'agreements')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'availability')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('', undefined)).toBeNull();
	});
});

describe('resolveTeacherDetailRouteState', () => {
	it('defers danger redirects while auth roles are still unknown', () => {
		expect(
			resolveTeacherDetailRouteState({
				routeId: 'teacher-1',
				tabParam: 'danger',
				authLoading: true,
				isTeacher: false,
				teacherUserId: null,
				isAdmin: false,
				isSiteAdmin: false,
			}),
		).toEqual({
			basePath: '/teachers/teacher-1',
			includeAgenda: true,
			includeDanger: false,
			activeTab: 'profile',
			tabRedirectTo: '/teachers/teacher-1/profile',
			targetTeacherUserId: null,
		});
	});

	it('blocks danger on the viewer own teacher page', () => {
		expect(
			resolveTeacherDetailRouteState({
				routeId: 'teacher-1',
				tabParam: 'danger',
				authLoading: false,
				isTeacher: true,
				teacherUserId: 'teacher-1',
				isAdmin: true,
				isSiteAdmin: false,
			}),
		).toEqual({
			basePath: '/teachers/teacher-1',
			includeAgenda: true,
			includeDanger: false,
			activeTab: 'profile',
			tabRedirectTo: '/teachers/teacher-1/profile',
			targetTeacherUserId: 'teacher-1',
		});
	});
});
