import { flattenAgreementClassJoin, unwrapJoin } from '@/lib/agreements/flattenAgreementClassJoin';
import type { AgreementTableRow, LessonFrequency } from '@/types/lesson-agreements';
import type { User } from '@/types/users';

type AgreementProfile = Pick<User, 'first_name' | 'last_name' | 'avatar_url' | 'email'> & {
	date_of_birth?: string | null;
};

export type RawAgreementRow = {
	id: string;
	created_at: string;
	start_date: string;
	end_date: string | null;
	is_active: boolean;
	notes: string | null;
	student_user_id: string;
	lesson_type_id: string;
	scheduled_class_id: string;
	lesson_form_option_id: string;
	price_youth_cents: number;
	price_adult_cents: number;
	stripe_schedule_id?: string | null;
	commitment_end?: string | null;
	cancellation_requested_at?: string | null;
	cancellation_effective_date?: string | null;
	subscription_status?: string | null;
	scheduled_classes:
		| {
				id: string;
				teacher_user_id: string;
				day_of_week: number;
				start_time: string;
				duration_minutes: number;
				frequency: LessonFrequency;
				max_participants: number;
				class_status: string;
				lesson_form_id: string;
		  }
		| {
				id: string;
				teacher_user_id: string;
				day_of_week: number;
				start_time: string;
				duration_minutes: number;
				frequency: LessonFrequency;
				max_participants: number;
				class_status: string;
				lesson_form_id: string;
		  }[]
		| null;
	lesson_types:
		| { id: string; name: string; icon: string; color: string }
		| { id: string; name: string; icon: string; color: string }[]
		| null;
};

const EMPTY_PROFILE: AgreementProfile = {
	first_name: '',
	last_name: '',
	avatar_url: null,
	email: '',
};

export function mapRawAgreementToTableRow(
	a: RawAgreementRow,
	profileMap: Map<string, AgreementProfile>,
	emptyStudent: AgreementProfile = EMPTY_PROFILE,
	emptyTeacher: AgreementProfile = EMPTY_PROFILE,
): AgreementTableRow {
	const flat = flattenAgreementClassJoin(a);
	const lt = unwrapJoin(a.lesson_types);
	const studentProfile = profileMap.get(a.student_user_id);
	const teacherProfile = profileMap.get(flat.teacher_user_id);

	return {
		id: a.id,
		created_at: a.created_at,
		day_of_week: flat.day_of_week,
		start_time: flat.start_time,
		start_date: a.start_date,
		end_date: a.end_date,
		is_active: a.is_active,
		notes: a.notes,
		student_user_id: a.student_user_id,
		teacher_user_id: flat.teacher_user_id,
		lesson_type_id: a.lesson_type_id,
		scheduled_class_id: a.scheduled_class_id,
		lesson_form_option_id: a.lesson_form_option_id,
		duration_minutes: flat.duration_minutes,
		frequency: flat.frequency,
		price_youth_cents: a.price_youth_cents,
		price_adult_cents: a.price_adult_cents,
		max_participants: flat.max_participants,
		stripe_schedule_id: a.stripe_schedule_id ?? null,
		commitment_end: a.commitment_end ?? null,
		cancellation_requested_at: a.cancellation_requested_at ?? null,
		cancellation_effective_date: a.cancellation_effective_date ?? null,
		subscription_status: a.subscription_status ?? null,
		student: studentProfile ?? emptyStudent,
		teacher: teacherProfile ?? emptyTeacher,
		lesson_type: {
			id: lt?.id ?? a.lesson_type_id,
			name: lt?.name ?? '',
			icon: lt?.icon ?? '',
			color: lt?.color ?? '',
		},
	};
}
