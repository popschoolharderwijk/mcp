import { describe, expect, it } from 'bun:test';
import { buildSignupLessonTypeCellLines } from '../../../src/lib/signup-requests/signupRequestsTableCellHelpers';

describe('buildSignupLessonTypeCellLines', () => {
	it('builds lines for a group lesson with all fields', () => {
		expect(
			buildSignupLessonTypeCellLines({
				lessonType: { id: 'lt-1', name: 'Piano', icon: 'piano', color: '#112233' },
				groupLabel: 'Groep: Groep A',
				showWaitlistBadge: false,
				optionLabel: '45 min',
			}),
		).toEqual([
			{ kind: 'lesson-type', lessonType: { id: 'lt-1', name: 'Piano', icon: 'piano', color: '#112233' } },
			{ kind: 'text', text: 'Groep: Groep A', muted: true },
			{ kind: 'text', text: '45 min', muted: true },
		]);
	});

	it('includes waitlist badge when no group is selected', () => {
		expect(
			buildSignupLessonTypeCellLines({
				lessonType: { id: 'lt-1', name: 'Piano', icon: null, color: null },
				groupLabel: null,
				showWaitlistBadge: true,
				optionLabel: null,
			}),
		).toEqual([
			{ kind: 'lesson-type', lessonType: { id: 'lt-1', name: 'Piano', icon: null, color: null } },
			{ kind: 'waitlist-badge' },
		]);
	});

	it('returns only lesson type for minimal individual lessons', () => {
		expect(
			buildSignupLessonTypeCellLines({
				lessonType: { id: 'lt-2', name: 'Gitaar', icon: 'guitar', color: '#abcdef' },
				groupLabel: null,
				showWaitlistBadge: false,
				optionLabel: null,
			}),
		).toEqual([
			{ kind: 'lesson-type', lessonType: { id: 'lt-2', name: 'Gitaar', icon: 'guitar', color: '#abcdef' } },
		]);
	});
});
