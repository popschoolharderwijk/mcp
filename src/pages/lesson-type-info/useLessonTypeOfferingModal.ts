import { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { emptyOfferingForm, type OfferingFormState } from '@/pages/lesson-type-info/types';
import type { OfferingRow } from '@/types/lesson-agreements';

interface UseLessonTypeOfferingModalParams {
	lessonTypeId: string | undefined;
	offerings: OfferingRow[];
	setOfferings: (offerings: OfferingRow[]) => void;
	selectedOfferingId: string | null;
	setSelectedOfferingId: (offeringId: string | null) => void;
}

function parseOptionalAge(value: string): number | null {
	const trimmed = value.trim();
	if (!trimmed) return null;
	const parsed = Number.parseFloat(trimmed.replace(',', '.'));
	if (!Number.isFinite(parsed)) return Number.NaN;
	return parsed;
}

function mapOfferingRowToForm(row: OfferingRow): OfferingFormState {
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

function validateOfferingParticipantCounts(form: OfferingFormState): string | null {
	const minParticipants = parsePositiveInt(form.min_participants);
	const maxParticipants = parsePositiveInt(form.max_participants);
	if (minParticipants == null) return 'Minimum deelnemers moet minstens 1 zijn';
	if (maxParticipants == null) return 'Maximum deelnemers moet minstens 1 zijn';
	if (minParticipants > maxParticipants) return 'Minimum mag niet groter zijn dan maximum';
	return validateFixedSeriesCount(form);
}

function validateFixedSeriesCount(form: OfferingFormState): string | null {
	if (form.event_mode !== 'fixed_series') return null;
	if (parsePositiveInt(form.series_lesson_count) == null) return 'Vul het aantal lessen in de reeks in';
	return null;
}

function validateOfferingAges(form: OfferingFormState): string | null {
	const minAge = parseOptionalAge(form.min_age);
	const maxAge = parseOptionalAge(form.max_age);
	const parseError = offeringAgeParseError(minAge, maxAge);
	if (parseError) return parseError;
	return offeringAgeRangeError(minAge, maxAge);
}

function offeringAgeParseError(minAge: number | null, maxAge: number | null): string | null {
	return singleAgeParseError(minAge, 'Minimumleeftijd') ?? singleAgeParseError(maxAge, 'Maximumleeftijd');
}

function singleAgeParseError(age: number | null, label: string): string | null {
	if (Number.isNaN(age)) return 'Leeftijd moet een getal zijn';
	if (ageIsNegative(age)) return `${label} mag niet negatief zijn`;
	return null;
}

function ageIsNegative(age: number | null): boolean {
	if (age == null) return false;
	return age < 0;
}

function offeringAgeRangeError(minAge: number | null, maxAge: number | null): string | null {
	if (minAge == null) return null;
	if (maxAge == null) return null;
	if (minAge > maxAge) return 'Minimumleeftijd mag niet groter zijn dan maximumleeftijd';
	return null;
}

function validateOfferingForm(form: OfferingFormState): string | null {
	if (!form.name.trim()) return 'Vul een naam in';
	return validateOfferingParticipantCounts(form) ?? validateOfferingAges(form);
}

function buildOfferingPersistPayload(form: OfferingFormState) {
	const seriesCount = form.event_mode === 'fixed_series' ? Number.parseInt(form.series_lesson_count, 10) : null;
	return {
		name: form.name.trim(),
		payment_mode: form.payment_mode,
		min_participants: Number.parseInt(form.min_participants, 10),
		max_participants: Number.parseInt(form.max_participants, 10),
		event_mode: form.event_mode,
		series_lesson_count: seriesCount,
		empty_class_policy: form.empty_class_policy,
		signup_policy: form.signup_policy,
		min_age: parseOptionalAge(form.min_age),
		max_age: parseOptionalAge(form.max_age),
		is_active: form.is_active,
	};
}

async function persistOffering(params: {
	lessonTypeId: string;
	editingId: string | null;
	payload: ReturnType<typeof buildOfferingPersistPayload>;
}): Promise<OfferingRow | null> {
	if (params.editingId) return persistOfferingUpdate(params.editingId, params.payload);
	return persistOfferingInsert(params.lessonTypeId, params.payload);
}

async function persistOfferingUpdate(
	editingId: string,
	payload: ReturnType<typeof buildOfferingPersistPayload>,
): Promise<OfferingRow | null> {
	const { data, error } = await supabase.from('offerings').update(payload).eq('id', editingId).select('*').single();
	return savedOfferingOrToast(data, error, 'Fout bij bijwerken aanbod');
}

async function persistOfferingInsert(
	lessonTypeId: string,
	payload: ReturnType<typeof buildOfferingPersistPayload>,
): Promise<OfferingRow | null> {
	const { data, error } = await supabase
		.from('offerings')
		.insert({ lesson_type_id: lessonTypeId, ...payload })
		.select('*')
		.single();
	return savedOfferingOrToast(data, error, 'Fout bij aanmaken aanbod');
}

function savedOfferingOrToast(
	data: OfferingRow | null,
	error: { code?: string; message?: string } | null,
	fallback: string,
): OfferingRow | null {
	if (savedOfferingOk(data, error)) return data;
	toastOfferingPersistError(offeringPersistErrorCode(error), offeringPersistErrorMessage(error), fallback);
	return null;
}

function savedOfferingOk(
	data: OfferingRow | null,
	error: { code?: string; message?: string } | null,
): data is OfferingRow {
	if (!data) return false;
	return !error;
}

function offeringPersistErrorCode(error: { code?: string } | null): string | undefined {
	if (!error) return undefined;
	return error.code;
}

function offeringPersistErrorMessage(error: { message?: string } | null): string | undefined {
	if (!error) return undefined;
	return error.message;
}

function toastOfferingPersistError(code: string | undefined, description: string | undefined, fallback: string): void {
	if (code === '23505') {
		toast.error('Er bestaat al een aanbod met deze naam', { description });
		return;
	}
	toast.error(fallback, { description });
}

function applySavedOffering(
	row: OfferingRow,
	editingId: string | null,
	offerings: OfferingRow[],
	setOfferings: (offerings: OfferingRow[]) => void,
	selectedOfferingId: string | null,
	setSelectedOfferingId: (offeringId: string | null) => void,
): void {
	if (editingId) {
		setOfferings(offerings.map((offering) => (offering.id === editingId ? row : offering)));
		toast.success('Aanbod bijgewerkt');
		return;
	}
	setOfferings([...offerings, row].toSorted((left, right) => left.name.localeCompare(right.name, 'nl')));
	if (!selectedOfferingId) setSelectedOfferingId(row.id);
	toast.success('Aanbod toegevoegd');
}

export function useLessonTypeOfferingModal({
	lessonTypeId,
	offerings,
	setOfferings,
	selectedOfferingId,
	setSelectedOfferingId,
}: UseLessonTypeOfferingModalParams) {
	const [open, setOpen] = useState(false);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [form, setForm] = useState<OfferingFormState>(emptyOfferingForm);
	const [saving, setSaving] = useState(false);

	const openCreate = () => {
		setEditingId(null);
		setForm(emptyOfferingForm);
		setOpen(true);
	};

	const openEdit = (offering: OfferingRow) => {
		setEditingId(offering.id);
		setForm(mapOfferingRowToForm(offering));
		setOpen(true);
	};

	const close = () => {
		setOpen(false);
		setEditingId(null);
		setForm(emptyOfferingForm);
	};

	const save = async () => {
		if (!lessonTypeId) {
			toast.error('Sla het lestype eerst op');
			return;
		}
		const errorMessage = validateOfferingForm(form);
		if (errorMessage) {
			toast.error(errorMessage);
			return;
		}

		setSaving(true);
		const payload = buildOfferingPersistPayload(form);
		const saved = await persistOffering({ lessonTypeId, editingId, payload });
		setSaving(false);
		if (!saved) return;
		applySavedOffering(saved, editingId, offerings, setOfferings, selectedOfferingId, setSelectedOfferingId);
		close();
	};

	return { open, editingId, form, setForm, saving, openCreate, openEdit, close, save };
}
