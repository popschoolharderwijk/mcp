import { describe, expect, it } from 'bun:test';
import {
	resolveLessonGroupsPageAccess,
	resolveLessonGroupsPageView,
} from '../../../src/lib/lesson-groups/lessonGroupsPageViewHelpers';

describe('resolveLessonGroupsPageAccess', () => {
	it('grants view to teachers and edit to admins', () => {
		expect(resolveLessonGroupsPageAccess(false, false, false, true)).toEqual({
			canView: true,
			canEdit: false,
		});
		expect(resolveLessonGroupsPageAccess(true, false, false, false)).toEqual({
			canView: true,
			canEdit: true,
		});
	});
});

describe('resolveLessonGroupsPageView', () => {
	it('returns redirect when the loaded user cannot view classes', () => {
		expect(resolveLessonGroupsPageView(false, false)).toBe('redirect');
	});

	it('returns content when the loaded user can view classes', () => {
		expect(resolveLessonGroupsPageView(false, true)).toBe('content');
	});
});
