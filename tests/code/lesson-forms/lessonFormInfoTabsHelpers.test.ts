import { describe, expect, it } from 'bun:test';
import {
	parseLessonFormInfoTab,
	resolveLessonFormInfoTabRedirect,
} from '../../../src/lib/lesson-forms/lessonFormInfoTabsHelpers';

describe('parseLessonFormInfoTab', () => {
	it('defaults to the default tab id when the tab is missing', () => {
		expect(parseLessonFormInfoTab(undefined)).toBe('lesvorm');
	});

	it('defaults to the default tab id when the tab is unknown', () => {
		expect(parseLessonFormInfoTab('prijzen')).toBe('lesvorm');
	});
});

describe('resolveLessonFormInfoTabRedirect', () => {
	it('redirects a lesson form path without a tab to the default tab', () => {
		expect(resolveLessonFormInfoTabRedirect('form-1', undefined)).toBe('/lesson-forms/form-1/lesvorm');
	});

	it('redirects an unknown tab to the default tab', () => {
		expect(resolveLessonFormInfoTabRedirect('form-1', 'prijzen')).toBe('/lesson-forms/form-1/lesvorm');
	});

	it('does not redirect a valid tab path', () => {
		expect(resolveLessonFormInfoTabRedirect('form-1', 'tarieven')).toBeNull();
	});

	it('does not redirect the create route', () => {
		expect(resolveLessonFormInfoTabRedirect('new', undefined)).toBeNull();
	});
});
