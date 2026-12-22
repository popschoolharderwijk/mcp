import { describe, expect, it } from 'bun:test';
import { buildSignupLessonTypeCellLines } from '../../../src/lib/signup-requests/signupRequestsTableCellHelpers';

describe('buildSignupLessonTypeCellLines', () => {
	it('builds lines for offering, class, and option', () => {
		expect(
			buildSignupLessonTypeCellLines({
				lessonType: { id: 'lt-1', name: 'Piano' },
				offeringLabel: 'Band',
				classLabel: 'Klas: Maandag · 16:00',
				showWaitlistBadge: false,
				optionLabel: '45 min',
			}),
		).toEqual([
			{ kind: 'lesson-type', lessonType: { id: 'lt-1', name: 'Piano' } },
			{ kind: 'text', text: 'Band', muted: true },
			{ kind: 'text', text: 'Klas: Maandag · 16:00', muted: true },
			{ kind: 'text', text: '45 min', muted: true },
		]);
	});

	it('includes waitlist badge when no class is selected', () => {
		expect(
			buildSignupLessonTypeCellLines({
				lessonType: { id: 'lt-1', name: 'Piano' },
				offeringLabel: 'Band',
				classLabel: null,
				showWaitlistBadge: true,
				optionLabel: null,
			}),
		).toEqual([
			{ kind: 'lesson-type', lessonType: { id: 'lt-1', name: 'Piano' } },
			{ kind: 'text', text: 'Band', muted: true },
			{ kind: 'waitlist-badge' },
		]);
	});

	it('returns lesson type and offering when no class or option is set', () => {
		expect(
			buildSignupLessonTypeCellLines({
				lessonType: { id: 'lt-2', name: 'Gitaar' },
				offeringLabel: '1-op-1',
				classLabel: null,
				showWaitlistBadge: false,
				optionLabel: null,
			}),
		).toEqual([
			{ kind: 'lesson-type', lessonType: { id: 'lt-2', name: 'Gitaar' } },
			{ kind: 'text', text: '1-op-1', muted: true },
		]);
	});
});
