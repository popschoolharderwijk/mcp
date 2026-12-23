import { deriveLessonFormPolicies } from '@/lib/lesson-forms/linkedLessonFormsHelpers';
import type { OfferingFormState } from '@/pages/lesson-type-info/types';
import type { LessonFormRow } from '@/types/lesson-agreements';

function parseOptionalAge(value: string): number | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	const parsed = Number.parseFloat(trimmed.replace(',', '.'));
	if (!Number.isFinite(parsed)) return Number.NaN;
	return parsed;
}

export function mapLessonFormRowToForm(row: LessonFormRow): OfferingFormState {
	return {
		name: row.name,
		payment_mode: row.payment_mode,
		min_participants: String(row.min_participants),
		max_participants: String(row.max_participants),
		event_mode: row.event_mode,
		series_lesson_count: row.series_lesson_count == null ? '' : String(row.series_lesson_count),
		empty_class_policy: row.empty_class_policy,
		signup_policy: row.signup_policy,
		min_age: row.min_age == null ? '' : String(row.min_age),
		max_age: row.max_age == null ? '' : String(row.max_age),
		is_active: row.is_active,
	};
}

function parsePositiveInt(value: string): number | null {
	const parsed = Number.parseInt(value, 10);
	if (!Number.isInteger(parsed) || parsed < 1) return null;
	return parsed;
}

function validateParticipantCounts(form: OfferingFormState): string | null {
	const minParticipants = parsePositiveInt(form.min_participants);
	const maxParticipants = parsePositiveInt(form.max_participants);
	if (minParticipants == null) return 'Minimum deelnemers moet minstens 1 zijn';
	if (maxParticipants == null) return 'Maximum deelnemers moet minstens 1 zijn';
	if (minParticipants > maxParticipants) return 'Minimum mag niet groter zijn dan maximum';
	if (form.event_mode !== 'fixed_series') return null;
	if (parsePositiveInt(form.series_lesson_count) == null) return 'Vul het aantal lessen in de reeks in';
	return null;
}

function singleAgeParseError(age: number | null, label: string): string | null {
	if (Number.isNaN(age)) return 'Leeftijd moet een getal zijn';
	if (age != null && age < 0) return `${label} mag niet negatief zijn`;
	return null;
}

function validateAges(form: OfferingFormState): string | null {
	const minAge = parseOptionalAge(form.min_age);
	const maxAge = parseOptionalAge(form.max_age);
	const parseError = singleAgeParseError(minAge, 'Minimumleeftijd') ?? singleAgeParseError(maxAge, 'Maximumleeftijd');
	if (parseError) return parseError;
	if (minAge == null || maxAge == null) return null;
	if (minAge > maxAge) return 'Minimumleeftijd mag niet groter zijn dan maximumleeftijd';
	return null;
}

export function validateLessonFormForm(form: OfferingFormState): string | null {
	if (!form.name.trim()) return 'Vul een naam in';
	return validateParticipantCounts(form) ?? validateAges(form);
}

export function buildLessonFormPersistPayload(form: OfferingFormState) {
	const seriesCount = form.event_mode === 'fixed_series' ? Number.parseInt(form.series_lesson_count, 10) : null;
	const policies = deriveLessonFormPolicies(form.payment_mode, form.event_mode);
	return {
		name: form.name.trim(),
		payment_mode: form.payment_mode,
		min_participants: Number.parseInt(form.min_participants, 10),
		max_participants: Number.parseInt(form.max_participants, 10),
		event_mode: form.event_mode,
		series_lesson_count: seriesCount,
		empty_class_policy: policies.empty_class_policy,
		signup_policy: policies.signup_policy,
		min_age: parseOptionalAge(form.min_age),
		max_age: parseOptionalAge(form.max_age),
		is_active: form.is_active,
	};
}
