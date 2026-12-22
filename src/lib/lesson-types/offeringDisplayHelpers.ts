import type {
	OfferingEventMode,
	OfferingPaymentMode,
	OfferingRow,
	OfferingSignupPolicy,
} from '@/types/lesson-agreements';

export function formatOfferingPaymentMode(mode: OfferingPaymentMode): string {
	return mode === 'one_off' ? 'Eenmalig' : 'Abonnement';
}

export function formatOfferingSignupPolicy(policy: OfferingSignupPolicy): string {
	return policy === 'join_class' ? 'Leerling kiest klas' : 'Medewerker wijst toe';
}

export function formatOfferingParticipants(min: number, max: number): string {
	return min === max ? String(min) : `${min}–${max}`;
}

export function formatOfferingPlaceCount(min: number, max: number): string {
	const places = formatOfferingParticipants(min, max);
	return min === 1 && max === 1 ? `${places} plaats` : `${places} plaatsen`;
}

function formatAgeValue(age: number): string {
	return Number.isInteger(age) ? String(age) : String(age).replace('.', ',');
}

export function formatOfferingAgeRange(minAge: number | null, maxAge: number | null): string {
	if (minAge == null && maxAge == null) return 'Alle leeftijden';
	if (minAge != null && maxAge == null) return `vanaf ${formatAgeValue(minAge)} jaar`;
	if (minAge == null && maxAge != null) return `t/m ${formatAgeValue(maxAge)} jaar`;
	if (minAge != null && maxAge != null) {
		return `${formatAgeValue(minAge)}–${formatAgeValue(maxAge)} jaar`;
	}
	return 'Alle leeftijden';
}

export function formatOfferingPlanning(eventMode: OfferingEventMode, seriesLessonCount: number | null): string {
	if (eventMode === 'fixed_series') {
		return seriesLessonCount == null ? 'Reeks' : `Reeks · ${seriesLessonCount}`;
	}
	return 'Terugkerend';
}

export function formatOfferingSummary(offering: OfferingRow): string {
	return [
		formatOfferingPaymentMode(offering.payment_mode),
		formatOfferingPlaceCount(offering.min_participants, offering.max_participants),
		formatOfferingPlanning(offering.event_mode, offering.series_lesson_count),
		formatOfferingAgeRange(offering.min_age, offering.max_age),
	].join(' · ');
}
