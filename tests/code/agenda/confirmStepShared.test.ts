import { describe, expect, it } from 'bun:test';
import { formatLessonPrice } from '../../../src/components/agreements/confirmStepHelpers';

describe('confirmStepHelpers', () => {
	it('formats lesson price in Dutch locale', () => {
		expect(formatLessonPrice(30)).toBe('€ 30,00 per les');
		expect(formatLessonPrice(null)).toBe('-');
	});
});
