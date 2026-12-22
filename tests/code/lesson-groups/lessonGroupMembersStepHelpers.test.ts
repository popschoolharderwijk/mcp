import { describe, expect, it } from 'bun:test';
import {
	formatIndicativeLessonRevenue,
	formatLessonGroupMemberCount,
	getLessonGroupMembersPlaceholder,
} from '../../../src/components/lesson-groups/wizard/lessonGroupMembersStepHelpers';

describe('getLessonGroupMembersPlaceholder', () => {
	it('asks for one student when the class seats one', () => {
		expect(getLessonGroupMembersPlaceholder(1)).toBe('Selecteer een leerling...');
	});

	it('includes the participant cap for multi-student classes', () => {
		expect(getLessonGroupMembersPlaceholder(8)).toBe('Voeg leerlingen toe (max. 8)...');
	});
});

describe('formatLessonGroupMemberCount', () => {
	it('shows selected count against the participant cap', () => {
		expect(formatLessonGroupMemberCount(3, 8)).toBe('Geselecteerd: 3 van 8');
	});
});

describe('formatIndicativeLessonRevenue', () => {
	it('returns null when there are no members', () => {
		expect(formatIndicativeLessonRevenue(0, 2500)).toBeNull();
	});

	it('returns null when the youth tariff is zero', () => {
		expect(formatIndicativeLessonRevenue(2, 0)).toBeNull();
	});

	it('formats youth cents times members for nl-NL locale', () => {
		expect(formatIndicativeLessonRevenue(2, 1250)).toBe('25,00');
	});
});
