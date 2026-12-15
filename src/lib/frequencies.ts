import { FREQUENCY_LABELS, getFrequencyLabel } from '@/lib/frequenciesHelpers';
import type { LessonFrequency } from '@/types/lesson-agreements';

export { getFrequencyLabel };

export const frequencyLabels: Record<LessonFrequency, string> = { ...FREQUENCY_LABELS };

/** Frequencies offered when creating lesson options / groups / agenda series. */
export const frequencyOptions = (['weekly', 'biweekly'] as const).map((value) => ({
	value: value as LessonFrequency,
	label: FREQUENCY_LABELS[value],
}));

export function formatLessonOptionSummary(option: {
	duration_minutes: number;
	frequency: LessonFrequency;
	price_per_lesson: number;
}): string {
	return `${option.duration_minutes} min · ${getFrequencyLabel(option.frequency)} · €${option.price_per_lesson}`;
}
