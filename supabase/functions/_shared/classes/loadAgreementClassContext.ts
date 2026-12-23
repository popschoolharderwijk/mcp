/** Load a lesson agreement together with its scheduled class and lesson form. */

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

function firstJoin<T>(value: T | T[] | null | undefined): T | null {
	if (value == null) return null;
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

type LessonFormPaymentMode = 'subscription' | 'one_off';
type ClassStatus = 'forming' | 'active' | 'underfilled' | 'closed';

interface AgreementClassLessonForm {
	payment_mode: LessonFormPaymentMode;
}

interface AgreementScheduledClass {
	id: string;
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	duration_minutes: number;
	frequency: string;
	class_status: ClassStatus;
	lesson_form_id: string;
	lesson_form_option_id: string;
	room_id: string | null;
	start_date: string;
	end_date: string | null;
	price_youth_cents: number;
	price_adult_cents: number;
	lesson_forms: AgreementClassLessonForm | AgreementClassLessonForm[] | null;
}

interface AgreementClassContextRow {
	id: string;
	student_user_id: string;
	lesson_type_id: string;
	scheduled_class_id: string;
	lesson_form_option_id: string;
	price_youth_cents: number;
	price_adult_cents: number;
	start_date: string;
	end_date: string | null;
	is_active: boolean;
	stripe_schedule_id: string | null;
	commitment_end: string | null;
	scheduled_classes: AgreementScheduledClass | AgreementScheduledClass[] | null;
	lesson_types: { name?: string } | { name?: string }[] | null;
}

interface FlattenedAgreementClassContext extends Omit<AgreementClassContextRow, 'scheduled_classes' | 'lesson_types'> {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	duration_minutes: number;
	frequency: string;
	class_status: ClassStatus;
	lesson_form_id: string;
	room_id: string | null;
	payment_mode: LessonFormPaymentMode;
	lessonTypeName: string;
}

const AGREEMENT_CLASS_CONTEXT_SELECT = `
	id, student_user_id, lesson_type_id, scheduled_class_id, lesson_form_option_id,
	price_youth_cents, price_adult_cents, start_date, end_date, is_active,
	stripe_schedule_id, commitment_end,
	lesson_types ( name ),
	scheduled_classes (
		id, teacher_user_id, day_of_week, start_time, duration_minutes, frequency,
		class_status, lesson_form_id, lesson_form_option_id, room_id, start_date, end_date,
		price_youth_cents, price_adult_cents,
		lesson_forms ( payment_mode )
	)
`;

function lessonTypeNameFromJoin(lessonTypes: AgreementClassContextRow['lesson_types']): string {
	const row = firstJoin(lessonTypes);
	return row?.name ?? '';
}

function flattenAgreementClassContext(row: AgreementClassContextRow): FlattenedAgreementClassContext | null {
	const scheduledClass = firstJoin(row.scheduled_classes);
	if (!scheduledClass) return null;
	const offering = firstJoin(scheduledClass.lesson_forms);
	if (!offering) return null;
	return {
		id: row.id,
		student_user_id: row.student_user_id,
		lesson_type_id: row.lesson_type_id,
		scheduled_class_id: row.scheduled_class_id,
		lesson_form_option_id: row.lesson_form_option_id,
		price_youth_cents: row.price_youth_cents,
		price_adult_cents: row.price_adult_cents,
		start_date: row.start_date,
		end_date: row.end_date,
		is_active: row.is_active,
		stripe_schedule_id: row.stripe_schedule_id,
		commitment_end: row.commitment_end,
		teacher_user_id: scheduledClass.teacher_user_id,
		day_of_week: scheduledClass.day_of_week,
		start_time: scheduledClass.start_time,
		duration_minutes: scheduledClass.duration_minutes,
		frequency: scheduledClass.frequency,
		class_status: scheduledClass.class_status,
		lesson_form_id: scheduledClass.lesson_form_id,
		room_id: scheduledClass.room_id,
		payment_mode: offering.payment_mode,
		lessonTypeName: lessonTypeNameFromJoin(row.lesson_types),
	};
}

export async function loadAgreementClassContext(
	admin: SupabaseClient,
	lessonAgreementId: string,
): Promise<FlattenedAgreementClassContext | null> {
	const { data, error } = await admin
		.from('lesson_agreements')
		.select(AGREEMENT_CLASS_CONTEXT_SELECT)
		.eq('id', lessonAgreementId)
		.maybeSingle();
	if (error || !data) return null;
	return flattenAgreementClassContext(data as AgreementClassContextRow);
}
