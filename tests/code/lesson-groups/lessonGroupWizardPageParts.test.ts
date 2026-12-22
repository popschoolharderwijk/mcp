import { describe, expect, it } from 'bun:test';
import {
	resolveLessonGroupWizardSubtitle,
	resolveLessonGroupWizardTitle,
} from '../../../src/components/lesson-groups/wizard/LessonGroupWizardPageParts';

describe('resolveLessonGroupWizardTitle', () => {
	it('returns the offering name when editing', () => {
		expect(resolveLessonGroupWizardTitle(true, 'Duo gitaar')).toBe('Duo gitaar');
	});

	it('returns the fallback edit title when the offering name is empty', () => {
		expect(resolveLessonGroupWizardTitle(true, '')).toBe('Klas bewerken');
	});

	it('returns the create title for a new class', () => {
		expect(resolveLessonGroupWizardTitle(false, '')).toBe('Nieuwe klas');
	});
});

describe('resolveLessonGroupWizardSubtitle', () => {
	it('returns the edit subtitle when editing', () => {
		expect(resolveLessonGroupWizardSubtitle(true)).toBe('Wijzig de klas en de deelnemers');
	});

	it('returns the create subtitle for a new class', () => {
		expect(resolveLessonGroupWizardSubtitle(false)).toBe('Stap voor stap een klas inplannen');
	});
});
