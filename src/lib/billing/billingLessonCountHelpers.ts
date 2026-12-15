import type { FrequencyKey } from '../frequenciesHelpers.ts';

/**
 * Billable lessons in a school year from configured lesson weeks.
 * Weekly = lesson_weeks; biweekly = floor(lesson_weeks / 2). Other frequencies are not offered.
 */
function lessonsPerSchoolYear(lessonWeeks: number, frequency: FrequencyKey): number {
	if (lessonWeeks <= 0) return 0;
	if (frequency === 'weekly') return lessonWeeks;
	if (frequency === 'biweekly') return Math.floor(lessonWeeks / 2);
	return 0;
}

/** Yearly/monthly cents from lesson weeks × price, spread over billing months. */
export function amountsFromLessonWeeks(input: {
	lessonWeeks: number;
	pricePerLessonCents: number;
	billingMonths: number;
	frequency: FrequencyKey;
}): { lessonsCount: number; yearlyCents: number; monthlyCents: number } {
	if (input.pricePerLessonCents <= 0 || input.lessonWeeks <= 0) {
		return { lessonsCount: 0, yearlyCents: 0, monthlyCents: 0 };
	}
	const lessonsCount = lessonsPerSchoolYear(input.lessonWeeks, input.frequency);
	const yearlyCents = lessonsCount * input.pricePerLessonCents;
	const monthlyCents = input.billingMonths > 0 ? Math.floor(yearlyCents / input.billingMonths) : 0;
	return { lessonsCount, yearlyCents, monthlyCents };
}
