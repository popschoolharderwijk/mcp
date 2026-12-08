import { describe, expect, it } from 'bun:test';
import {
	formatAgreementLessonTypeLabel,
	formatAgreementPeriodLabel,
} from '../../../src/lib/agreements/agreementOverviewHelpers';

describe('agreementOverviewHelpers', () => {
	it('formats period and lesson type label with missing-field fallbacks', () => {
		expect(formatAgreementPeriodLabel('2026-12-11', '2027-06-08')).toBe('11-12-2026 t/m 08-06-2027');
		expect(formatAgreementPeriodLabel('2026-12-11', null)).toBe('11-12-2026 t/m Geen');
		expect(
			formatAgreementLessonTypeLabel({
				name: 'Bandcoaching',
				durationMinutes: 60,
				frequency: 'biweekly',
			}),
		).toBe('Bandcoaching · 60 min · Tweewekelijks');
		expect(
			formatAgreementLessonTypeLabel({
				name: 'Piano',
				durationMinutes: null,
				frequency: 'weekly',
			}),
		).toBe('-');
	});
});
