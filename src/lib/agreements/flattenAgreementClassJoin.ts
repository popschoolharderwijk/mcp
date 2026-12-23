import type { LessonFrequency } from '@/types/lesson-agreements';

type ScheduledClassJoin = {
	id: string;
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	max_participants: number;
	class_status: string;
	lesson_form_id: string;
	start_date?: string;
	end_date?: string | null;
};

export function unwrapJoin<T>(value: T | T[] | null | undefined): T | null {
	if (!value) return null;
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** Copy timetable fields from a nested scheduled_classes join onto a flat row. */
export function flattenAgreementClassJoin<
	T extends { scheduled_classes?: ScheduledClassJoin | ScheduledClassJoin[] | null },
>(row: T): T & Omit<ScheduledClassJoin, 'id'> & { scheduled_class_id: string } {
	const cls = unwrapJoin(row.scheduled_classes);
	if (!cls) {
		throw new Error('Agreement is missing scheduled_classes join');
	}
	return {
		...row,
		teacher_user_id: cls.teacher_user_id,
		day_of_week: cls.day_of_week,
		start_time: cls.start_time,
		duration_minutes: cls.duration_minutes,
		frequency: cls.frequency,
		max_participants: cls.max_participants,
		class_status: cls.class_status,
		lesson_form_id: cls.lesson_form_id,
		scheduled_class_id: cls.id,
	};
}

export const AGREEMENT_CLASS_SELECT =
	'id, student_user_id, lesson_type_id, scheduled_class_id, lesson_form_option_id, price_youth_cents, price_adult_cents, start_date, end_date, is_active, notes, created_at, stripe_schedule_id, commitment_end, cancellation_requested_at, cancellation_effective_date, scheduled_classes(id, teacher_user_id, day_of_week, start_time, duration_minutes, frequency, max_participants, class_status, lesson_form_id, start_date, end_date), lesson_types(id, name, icon, color)';
