import { describe, expect, it } from 'bun:test';
import {
	parseLessonTypeInfoTab,
	resolveLessonTypeInfoTabRedirect,
} from '../../../src/lib/lesson-types/lessonTypeInfoTabsHelpers';

describe('parseLessonTypeInfoTab', () => {
	it('defaults to the default tab id when the tab is missing', () => {
		expect(parseLessonTypeInfoTab(undefined)).toBe('lestype');
	});

	it('defaults to the default tab id when the tab is unknown', () => {
		expect(parseLessonTypeInfoTab('prijzen')).toBe('lestype');
	});
});

describe('resolveLessonTypeInfoTabRedirect', () => {
	it('redirects a lesson type path without a tab to the default tab', () => {
		expect(resolveLessonTypeInfoTabRedirect('type-1', undefined)).toBe('/lesson-types/type-1/lestype');
	});

	it('redirects an unknown tab to the default tab', () => {
		expect(resolveLessonTypeInfoTabRedirect('type-1', 'prijzen')).toBe('/lesson-types/type-1/lestype');
	});

	it('does not redirect a valid tab path', () => {
		expect(resolveLessonTypeInfoTabRedirect('type-1', 'lesvormen')).toBeNull();
	});

	it('does not redirect the create route', () => {
		expect(resolveLessonTypeInfoTabRedirect('new', undefined)).toBeNull();
	});
});
