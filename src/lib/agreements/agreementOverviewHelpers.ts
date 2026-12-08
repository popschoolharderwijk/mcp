import { formatDbDateToUi } from '@/lib/date/date-format';
import { frequencyLabels } from '@/lib/frequencies';
import type { LessonFrequency } from '@/types/lesson-agreements';

/** Inclusive start–end period label for UI; missing end uses the empty-end placeholder. */
export function formatAgreementPeriodLabel(startDate: string, endDate: string | null): string {
	const startLabel = startDate ? formatDbDateToUi(startDate) : '-';
	const endLabel = endDate?.trim() ? formatDbDateToUi(endDate) : 'Geen';
	return `${startLabel} t/m ${endLabel}`;
}

function isLessonFrequency(value: string): value is LessonFrequency {
	return value in frequencyLabels;
}

/** Lesson type name with duration and frequency label, or "-" when any part is missing. */
export function formatAgreementLessonTypeLabel(input: {
	name: string | null | undefined;
	durationMinutes: number | null | undefined;
	frequency: string | null | undefined;
}): string {
	const name = input.name?.trim();
	const frequencyLabel =
		input.frequency && isLessonFrequency(input.frequency) ? frequencyLabels[input.frequency] : null;
	if (!name || input.durationMinutes == null || !frequencyLabel) return '-';
	return `${name} · ${input.durationMinutes} min · ${frequencyLabel}`;
}
