import type {
	LessonFormEventMode,
	LessonFormPaymentMode,
	LessonFormRow,
	LessonFormSignupPolicy,
} from '@/types/lesson-agreements';

export function formatLessonFormPaymentMode(mode: LessonFormPaymentMode): string {
	return mode === 'one_off' ? 'Eenmalig' : 'Abonnement';
}

export function formatLessonFormSignupPolicy(policy: LessonFormSignupPolicy): string {
	return policy === 'join_class' ? 'Leerling kiest klas' : 'Medewerker wijst toe';
}

export function formatLessonFormParticipants(min: number, max: number): string {
	return min === max ? String(min) : `${min}–${max}`;
}

export function formatLessonFormPlaceCount(min: number, max: number): string {
	const places = formatLessonFormParticipants(min, max);
	return min === 1 && max === 1 ? `${places} plaats` : `${places} plaatsen`;
}

function formatAgeValue(age: number): string {
	return Number.isInteger(age) ? String(age) : String(age).replace('.', ',');
}

export function formatLessonFormAgeRange(minAge: number | null, maxAge: number | null): string {
	if (minAge == null && maxAge == null) return 'Alle leeftijden';
	if (minAge != null && maxAge == null) return `vanaf ${formatAgeValue(minAge)} jaar`;
	if (minAge == null && maxAge != null) return `t/m ${formatAgeValue(maxAge)} jaar`;
	if (minAge != null && maxAge != null) {
		return `${formatAgeValue(minAge)}–${formatAgeValue(maxAge)} jaar`;
	}
	return 'Alle leeftijden';
}

export function formatLessonFormPlanning(eventMode: LessonFormEventMode, seriesLessonCount: number | null): string {
	if (eventMode === 'fixed_series') {
		return seriesLessonCount == null ? 'Reeks' : `Reeks · ${seriesLessonCount}`;
	}
	return 'Terugkerend';
}

export function formatLessonFormSummary(form: LessonFormRow): string {
	return [
		formatLessonFormPaymentMode(form.payment_mode),
		formatLessonFormPlaceCount(form.min_participants, form.max_participants),
		formatLessonFormPlanning(form.event_mode, form.series_lesson_count),
		formatLessonFormAgeRange(form.min_age, form.max_age),
	].join(' · ');
}
