import { describe, expect, it } from 'bun:test';
import {
	buildTeacherDetailPath,
	resolveTeacherDetailBasePath,
	resolveTeacherDetailTabRedirect,
	resolveTeacherDetailTabRoute,
} from '../../../src/lib/teachers/teacherDetailTabsHelpers';

describe('teacher detail tab routes', () => {
	it('builds paths for teacher id and own profile', () => {
		expect(resolveTeacherDetailBasePath('teacher-1')).toBe('/teachers/teacher-1');
		expect(resolveTeacherDetailBasePath(undefined)).toBe('/profile');
		expect(resolveTeacherDetailTabRoute('/teachers/teacher-1', 'agenda')).toBe('/teachers/teacher-1/agenda');
		expect(resolveTeacherDetailTabRoute('/profile', 'profile')).toBe('/profile');
		expect(buildTeacherDetailPath('teacher-1')).toBe('/teachers/teacher-1/profile');
		expect(buildTeacherDetailPath('teacher-1', 'address')).toBe('/teachers/teacher-1/address');
		expect(buildTeacherDetailPath('teacher-1', 'agreements')).toBe('/teachers/teacher-1/agreements');
		expect(buildTeacherDetailPath('teacher-1', 'availability')).toBe('/teachers/teacher-1/availability');
	});

	it('redirects when the tab segment is missing or invalid', () => {
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', undefined)).toBe('/teachers/teacher-1/profile');
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'nope')).toBe('/teachers/teacher-1/profile');
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'profile')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'agreements')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/teachers/teacher-1', 'availability')).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/profile', undefined)).toBeNull();
		expect(resolveTeacherDetailTabRedirect('/profile', 'profile')).toBe('/profile');
		expect(resolveTeacherDetailTabRedirect('/profile', 'agenda')).toBe('/profile');
		expect(resolveTeacherDetailTabRedirect('/profile', 'availability')).toBeNull();
	});
});
