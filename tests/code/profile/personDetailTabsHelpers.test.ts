import { describe, expect, it } from 'bun:test';
import {
	buildPersonDetailPath,
	buildPersonDetailTabItems,
	buildTeacherDetailTabItems,
	parsePersonDetailTab,
	resolvePersonDetailIncludeDanger,
	resolvePersonDetailTabRedirect,
	resolvePersonDetailTabRoute,
} from '../../../src/lib/profile/personDetailTabsHelpers';

describe('parsePersonDetailTab', () => {
	it('returns profile for missing or invalid tabs', () => {
		expect(parsePersonDetailTab(undefined)).toBe('profile');
		expect(parsePersonDetailTab('unknown')).toBe('profile');
	});

	it('rejects agenda when includeAgenda is false', () => {
		expect(parsePersonDetailTab('agenda', { includeAgenda: false })).toBe('profile');
		expect(parsePersonDetailTab('address', { includeAgenda: false })).toBe('address');
	});

	it('rejects danger unless includeDanger is true', () => {
		expect(parsePersonDetailTab('danger')).toBe('profile');
		expect(parsePersonDetailTab('danger', { includeDanger: true })).toBe('danger');
	});

	it('rejects teacher-only tabs unless includeTeacherTabs is true', () => {
		expect(parsePersonDetailTab('lesson-types')).toBe('profile');
		expect(parsePersonDetailTab('agreements')).toBe('profile');
		expect(parsePersonDetailTab('availability')).toBe('profile');
		expect(parsePersonDetailTab('lesson-types', { includeTeacherTabs: true })).toBe('lesson-types');
		expect(parsePersonDetailTab('agreements', { includeTeacherTabs: true })).toBe('agreements');
		expect(parsePersonDetailTab('availability', { includeTeacherTabs: true })).toBe('availability');
	});
});

describe('person detail tab routes', () => {
	it('builds paths from a base path and tab', () => {
		expect(resolvePersonDetailTabRoute('/users/u-1', 'agenda')).toBe('/users/u-1/agenda');
		expect(buildPersonDetailPath('/users/u-1')).toBe('/users/u-1/profile');
		expect(buildPersonDetailPath('/users/u-1', 'address')).toBe('/users/u-1/address');
	});

	it('uses bare /profile for the default own-profile tab', () => {
		expect(resolvePersonDetailTabRoute('/profile', 'profile')).toBe('/profile');
		expect(resolvePersonDetailTabRoute('/profile', 'address')).toBe('/profile/address');
		expect(buildPersonDetailPath('/profile')).toBe('/profile');
	});

	it('redirects when the tab segment is missing or invalid', () => {
		expect(resolvePersonDetailTabRedirect('/users/u-1', undefined)).toBe('/users/u-1/profile');
		expect(resolvePersonDetailTabRedirect('/users/u-1', 'nope')).toBe('/users/u-1/profile');
		expect(resolvePersonDetailTabRedirect('/users/u-1', 'profile')).toBeNull();
	});

	it('keeps bare /profile and collapses /profile/profile', () => {
		expect(resolvePersonDetailTabRedirect('/profile', undefined)).toBeNull();
		expect(resolvePersonDetailTabRedirect('/profile', 'profile')).toBe('/profile');
		expect(resolvePersonDetailTabRedirect('/profile', 'address')).toBeNull();
		expect(resolvePersonDetailTabRedirect('/profile', 'agenda', { includeAgenda: false })).toBe('/profile');
	});

	it('redirects teacher-only tabs to profile when includeTeacherTabs is false', () => {
		expect(resolvePersonDetailTabRedirect('/users/u-1', 'lesson-types')).toBe('/users/u-1/profile');
		expect(resolvePersonDetailTabRedirect('/profile', 'lesson-types')).toBe('/profile');
		expect(
			resolvePersonDetailTabRedirect('/teachers/t-1', 'lesson-types', { includeTeacherTabs: true }),
		).toBeNull();
	});
});

describe('teacher detail tab items', () => {
	it('places lesson types after address, then agreements and availability, and omits agenda when includeAgenda is false', () => {
		const withAgenda = buildTeacherDetailTabItems(4, 3, 2);
		expect(withAgenda.map((item) => item.value)).toEqual([
			'profile',
			'address',
			'lesson-types',
			'agreements',
			'availability',
			'agenda',
		]);
		expect(withAgenda.find((item) => item.value === 'lesson-types')?.label).toBe('Lestypen (4)');
		expect(withAgenda.find((item) => item.value === 'agreements')?.label).toBe('Lesovereenkomsten (3)');
		expect(withAgenda.find((item) => item.value === 'availability')?.label).toBe('Beschikbaarheid (2)');
		expect(buildTeacherDetailTabItems(0, 0, 0, { includeAgenda: false }).map((item) => item.value)).toEqual([
			'profile',
			'address',
			'lesson-types',
			'agreements',
			'availability',
		]);
		expect(buildPersonDetailTabItems({ includeAgenda: false }).some((item) => item.value === 'agenda')).toBe(false);
	});

	it('appends Account tab when includeDanger is true', () => {
		expect(buildPersonDetailTabItems({ includeDanger: true }).at(-1)).toEqual({
			value: 'danger',
			label: 'Account',
			tone: 'destructive',
		});
		expect(
			buildTeacherDetailTabItems(0, 0, 0, { includeAgenda: false, includeDanger: true }).map(
				(item) => item.value,
			),
		).toEqual(['profile', 'address', 'lesson-types', 'agreements', 'availability', 'danger']);
	});
});

describe('resolvePersonDetailIncludeDanger', () => {
	it('blocks self and peek even when delete is otherwise allowed', () => {
		expect(
			resolvePersonDetailIncludeDanger({
				isPeek: false,
				isOwnProfile: false,
				canManageDelete: true,
				isSelf: true,
			}),
		).toBe(false);
		expect(
			resolvePersonDetailIncludeDanger({
				isPeek: true,
				isOwnProfile: false,
				canManageDelete: true,
			}),
		).toBe(false);
		expect(
			resolvePersonDetailIncludeDanger({
				isPeek: false,
				isOwnProfile: false,
				canManageDelete: true,
				isSelf: false,
			}),
		).toBe(true);
	});
});
