import { describe, expect, it } from 'bun:test';
import {
	resolveNoLessonPeriodEditorDialogTitle,
	resolveNoLessonPeriodEndDateChange,
	resolveNoLessonPeriodStartDateChange,
	shouldShowNoLessonPeriodEndDateError,
	shouldShowNoLessonPeriodWholeWeekError,
} from '../../../src/lib/settings/noLessonPeriodEditorHelpers';

describe('resolveNoLessonPeriodEditorDialogTitle', () => {
	it('returns edit title when editing', () => {
		expect(resolveNoLessonPeriodEditorDialogTitle({ name: 'Kerst' })).toBe('Periode bewerken');
	});

	it('returns create title when not editing', () => {
		expect(resolveNoLessonPeriodEditorDialogTitle(null)).toBe('Nieuwe lesvrije periode');
	});
});

describe('shouldShowNoLessonPeriodEndDateError', () => {
	it('returns true when end date is before start date', () => {
		expect(shouldShowNoLessonPeriodEndDateError('2026-12-25', '2026-12-20')).toBe(true);
	});

	it('returns false when dates are valid', () => {
		expect(shouldShowNoLessonPeriodEndDateError('2026-12-20', '2026-12-25')).toBe(false);
	});

	it('returns false when dates are incomplete', () => {
		expect(shouldShowNoLessonPeriodEndDateError('', '2026-12-25')).toBe(false);
	});
});

describe('shouldShowNoLessonPeriodWholeWeekError', () => {
	it('returns true when end is on or after start but no full week fits', () => {
		expect(shouldShowNoLessonPeriodWholeWeekError('2026-12-21', '2026-12-23')).toBe(true);
	});

	it('returns false for a full week range', () => {
		expect(shouldShowNoLessonPeriodWholeWeekError('2026-12-21', '2026-12-27')).toBe(false);
	});

	it('returns false when end is before start (end-date error owns that case)', () => {
		expect(shouldShowNoLessonPeriodWholeWeekError('2026-12-25', '2026-12-20')).toBe(false);
	});
});

describe('resolveNoLessonPeriod date changes', () => {
	it('keeps a raw end date when the picked range has no full week', () => {
		expect(resolveNoLessonPeriodEndDateChange({ start_date: '2026-12-21', end_date: '' }, '2026-12-23')).toEqual({
			start_date: '2026-12-21',
			end_date: '2026-12-23',
		});
	});

	it('snaps both ends when a full week fits', () => {
		expect(resolveNoLessonPeriodStartDateChange({ start_date: '', end_date: '2026-12-27' }, '2026-12-21')).toEqual({
			start_date: '2026-12-21',
			end_date: '2026-12-27',
		});
	});

	it('clears start or end when the picker value is null', () => {
		expect(
			resolveNoLessonPeriodStartDateChange({ start_date: '2026-12-21', end_date: '2026-12-27' }, null),
		).toEqual({ start_date: '', end_date: '2026-12-27' });
		expect(resolveNoLessonPeriodEndDateChange({ start_date: '2026-12-21', end_date: '2026-12-27' }, null)).toEqual({
			start_date: '2026-12-21',
			end_date: '',
		});
	});
});
