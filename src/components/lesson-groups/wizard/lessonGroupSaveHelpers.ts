import type { SupabaseClient } from '@supabase/supabase-js';
import type { LessonGroupFormState } from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import { peakOverlappingClassSeats } from '@/lib/classes/classSeatHelpers';
import { addDaysToDateStr, formatDateToDb, now } from '@/lib/date/date-format';
import { normalizeTime } from '@/lib/time/time-format';
import type { EmptyClassPolicy, LessonFrequency } from '@/types/lesson-agreements';

export function normalizeLessonGroupStartTime(startTime: string): string {
	return normalizeTime(startTime);
}

export function buildScheduledClassInsertPayload(
	form: LessonGroupFormState,
	slot: SlotWithStatus,
	startTime: string,
	catalog: {
		duration_minutes: number;
		frequency: LessonFrequency;
		price_youth_cents: number;
		price_adult_cents: number;
		empty_class_policy: EmptyClassPolicy;
		min_participants: number;
		max_participants: number;
		min_age: number | null;
		max_age: number | null;
		lesson_type_id: string;
	},
) {
	return {
		lesson_type_id: catalog.lesson_type_id,
		lesson_form_id: form.lessonFormId,
		lesson_form_option_id: form.lessonFormOptionId,
		teacher_user_id: form.teacherUserId,
		day_of_week: slot.day_of_week,
		start_time: startTime,
		start_date: form.startDate,
		end_date: form.endDate || null,
		duration_minutes: catalog.duration_minutes,
		frequency: catalog.frequency,
		price_youth_cents: catalog.price_youth_cents,
		price_adult_cents: catalog.price_adult_cents,
		empty_class_policy: catalog.empty_class_policy,
		min_participants: catalog.min_participants,
		max_participants: catalog.max_participants,
		min_age: catalog.min_age,
		max_age: catalog.max_age,
		room_id: form.roomId,
		class_status: 'forming' as const,
	};
}

function buildScheduledClassUpdatePayload(form: LessonGroupFormState, slot: SlotWithStatus, startTime: string) {
	if (!form.teacherUserId) {
		throw new Error('Missing teacher');
	}
	return {
		teacher_user_id: form.teacherUserId,
		day_of_week: slot.day_of_week,
		start_time: startTime,
		start_date: form.startDate,
		end_date: form.endDate || null,
		room_id: form.roomId,
	};
}

async function loadClassCatalogSnapshot(
	supabase: SupabaseClient,
	lessonTypeId: string,
	lessonFormId: string,
	lessonFormOptionId: string,
): Promise<{
	lesson_type_id: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	price_youth_cents: number;
	price_adult_cents: number;
	empty_class_policy: EmptyClassPolicy;
	min_participants: number;
	max_participants: number;
	min_age: number | null;
	max_age: number | null;
}> {
	const [{ data: form, error: formError }, { data: option, error: optionError }] = await Promise.all([
		supabase
			.from('lesson_forms')
			.select('empty_class_policy, min_participants, max_participants, min_age, max_age')
			.eq('id', lessonFormId)
			.single(),
		supabase
			.from('lesson_form_options')
			.select('duration_minutes, frequency, price_youth_cents, price_adult_cents, lesson_form_id')
			.eq('id', lessonFormOptionId)
			.single(),
	]);
	if (formError || !form) throw formError ?? new Error('Lesvorm niet gevonden');
	if (optionError || !option) throw optionError ?? new Error('Lesoptie niet gevonden');
	if (option.lesson_form_id !== lessonFormId) throw new Error('Lesoptie hoort niet bij deze lesvorm');
	return {
		lesson_type_id: lessonTypeId,
		duration_minutes: option.duration_minutes,
		frequency: option.frequency,
		price_youth_cents: option.price_youth_cents,
		price_adult_cents: option.price_adult_cents,
		empty_class_policy: form.empty_class_policy,
		min_participants: form.min_participants,
		max_participants: form.max_participants,
		min_age: form.min_age,
		max_age: form.max_age,
	};
}

export async function persistScheduledClassRecord(
	supabase: SupabaseClient,
	isEditMode: boolean,
	classId: string | undefined,
	form: LessonGroupFormState,
	slot: SlotWithStatus,
	startTime: string,
): Promise<string> {
	if (isEditMode && classId) {
		const { error } = await supabase
			.from('scheduled_classes')
			.update(buildScheduledClassUpdatePayload(form, slot, startTime))
			.eq('id', classId);
		if (error) throw error;
		return classId;
	}

	if (!form.lessonTypeId || !form.lessonFormId || !form.lessonFormOptionId || !form.teacherUserId) {
		throw new Error('Missing lesson form option');
	}
	const catalog = await loadClassCatalogSnapshot(
		supabase,
		form.lessonTypeId,
		form.lessonFormId,
		form.lessonFormOptionId,
	);
	const { data, error } = await supabase
		.from('scheduled_classes')
		.insert({
			...buildScheduledClassInsertPayload(form, slot, startTime, catalog),
			lesson_form_id: form.lessonFormId,
			lesson_form_option_id: form.lessonFormOptionId,
			teacher_user_id: form.teacherUserId,
		})
		.select('id')
		.single();
	if (error) throw error;
	return data.id;
}

export async function activateClassWhenMinReached(supabase: SupabaseClient, classId: string): Promise<boolean> {
	const { data: cls } = await supabase
		.from('scheduled_classes')
		.select('id, min_participants, class_status, start_date')
		.eq('id', classId)
		.maybeSingle();
	if (!cls || cls.class_status === 'closed' || cls.class_status === 'active') {
		return cls?.class_status === 'active';
	}

	const today = formatDateToDb(now());
	const { data: agreements } = await supabase
		.from('lesson_agreements')
		.select('start_date, end_date')
		.eq('scheduled_class_id', classId);
	const seats = peakOverlappingClassSeats(
		(agreements ?? []).filter((agreement) => !agreement.end_date || agreement.end_date >= today),
	);
	if (seats < cls.min_participants) return false;

	const { error } = await supabase.from('scheduled_classes').update({ class_status: 'active' }).eq('id', classId);
	return !error;
}

export function agreementEndDateForRemoval(startDate: string, today: string): string {
	const yesterday = addDaysToDateStr(today, -1);
	if (yesterday >= startDate) return yesterday;
	return startDate;
}
