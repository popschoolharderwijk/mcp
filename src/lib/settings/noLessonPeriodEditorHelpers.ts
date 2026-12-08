import { snapNoLessonPeriodToWholeWeeks } from '@/lib/billing/lessonWeeksCheckHelpers';

export function resolveNoLessonPeriodEditorDialogTitle(editing: { name: string } | null): string {
	return editing ? 'Periode bewerken' : 'Nieuwe lesvrije periode';
}

export function shouldShowNoLessonPeriodEndDateError(startDate: string, endDate: string): boolean {
	return startDate.length > 0 && endDate.length > 0 && endDate < startDate;
}

/** True when end ≥ start but no full Monday–Sunday week fits after snapping. */
export function shouldShowNoLessonPeriodWholeWeekError(startDate: string, endDate: string): boolean {
	if (startDate.length === 0 || endDate.length === 0 || endDate < startDate) return false;
	const snapped = snapNoLessonPeriodToWholeWeeks(startDate, endDate);
	return snapped.end_date < snapped.start_date;
}

type PeriodDates = { start_date: string; end_date: string };

/**
 * Apply a new start date (`null` clears). Keep the raw value when end ≥ start still
 * has no full week; otherwise snap both ends to whole weeks.
 */
export function resolveNoLessonPeriodStartDateChange(current: PeriodDates, nextStart: string | null): PeriodDates {
	if (!nextStart) return { start_date: '', end_date: current.end_date };
	if (!current.end_date) return { start_date: nextStart, end_date: '' };
	const snapped = snapNoLessonPeriodToWholeWeeks(nextStart, current.end_date);
	if (current.end_date >= nextStart && snapped.end_date < snapped.start_date) {
		return { start_date: nextStart, end_date: current.end_date };
	}
	return { start_date: snapped.start_date, end_date: snapped.end_date };
}

/**
 * Apply a new end date (`null` clears). Keep the raw value when end ≥ start still
 * has no full week; otherwise snap both ends to whole weeks.
 */
export function resolveNoLessonPeriodEndDateChange(current: PeriodDates, nextEnd: string | null): PeriodDates {
	if (!nextEnd) return { start_date: current.start_date, end_date: '' };
	if (!current.start_date) return { start_date: '', end_date: nextEnd };
	const snapped = snapNoLessonPeriodToWholeWeeks(current.start_date, nextEnd);
	if (nextEnd >= current.start_date && snapped.end_date < snapped.start_date) {
		return { start_date: current.start_date, end_date: nextEnd };
	}
	return { start_date: snapped.start_date, end_date: snapped.end_date };
}
