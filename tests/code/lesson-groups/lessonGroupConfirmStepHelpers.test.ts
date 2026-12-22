import { describe, expect, it } from 'bun:test';
import {
	formatLessonGroupPeriodText,
	formatLessonGroupPriceText,
	formatLessonGroupScheduleText,
	resolveLessonGroupMembersDisplay,
} from '../../../src/lib/lesson-groups/lessonGroupConfirmStepHelpers';
import { formatCentsNl } from '../../../src/lib/stripe/paymentLinkPageHelpers';

describe('formatLessonGroupScheduleText', () => {
	it('returns a dash when slot is missing', () => {
		expect(formatLessonGroupScheduleText(null, 45, 'weekly')).toBe('-');
	});

	it('formats the schedule text when slot is present', () => {
		expect(formatLessonGroupScheduleText({ day_of_week: 1, start_time: '14:30:00' }, 45, 'weekly')).toBe(
			'Maandag 14:30 · 45 min · Wekelijks',
		);
	});
});

describe('formatLessonGroupPeriodText', () => {
	it('formats open-ended periods', () => {
		expect(formatLessonGroupPeriodText('2026-09-01', null, (value) => `ui-${value}`)).toBe(
			'ui-2026-09-01 t/m Geen einde',
		);
	});
});

describe('formatLessonGroupPriceText', () => {
	it('formats youth and adult tariffs', () => {
		expect(formatLessonGroupPriceText(2500, 3000)).toBe(
			`${formatCentsNl(2500)} jeugd · ${formatCentsNl(3000)} volwassene`,
		);
	});
});

describe('resolveLessonGroupMembersDisplay', () => {
	it('returns empty display for zero members', () => {
		expect(resolveLessonGroupMembersDisplay(0)).toEqual({
			kind: 'empty',
			label: 'Nog geen leerlingen',
		});
	});

	it('returns singular and plural member labels', () => {
		expect(resolveLessonGroupMembersDisplay(1)).toEqual({
			kind: 'single',
			label: '1 deelnemer',
		});
		expect(resolveLessonGroupMembersDisplay(3)).toEqual({
			kind: 'multiple',
			label: '3 deelnemers',
		});
	});
});
