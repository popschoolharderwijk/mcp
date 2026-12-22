/**
 * Centralized type definitions for lesson agreements
 * These types extend the generated Supabase types with joined relations
 */

import type { Enums, Tables } from '@/integrations/supabase/types';
import type { User } from '@/types/users';

type LessonAgreementRow = Tables<'lesson_agreements'>;
export type LessonTypeRow = Tables<'lesson_types'>;
export type OfferingRow = Tables<'offerings'>;
export type OfferingOptionRow = Tables<'offering_options'>;
export type ScheduledClassRow = Tables<'scheduled_classes'>;

/** Lesson scheduling frequency from Supabase enum (use this instead of defining locally) */
export type LessonFrequency = Enums<'lesson_frequency'>;
export type ClassStatus = Enums<'class_status'>;
export type OfferingPaymentMode = Enums<'offering_payment_mode'>;
export type OfferingEventMode = Enums<'offering_event_mode'>;
export type EmptyClassPolicy = Enums<'empty_class_policy'>;
export type OfferingSignupPolicy = Enums<'offering_signup_policy'>;

/** Common lesson type display fields (id, name, icon, color) */
export type LessonTypeDisplayFields = Pick<LessonTypeRow, 'id' | 'name' | 'icon' | 'color'>;

type LessonTypeJoined = LessonTypeDisplayFields;

/** Timetable fields copied from the scheduled class onto list/detail views. */
type ClassTimetableFields = Pick<
	ScheduledClassRow,
	'day_of_week' | 'start_time' | 'duration_minutes' | 'frequency' | 'teacher_user_id'
>;

/** Base agreement fields shared by query/with-student types (no profiles, no joins) */
type LessonAgreementBaseFields = Pick<
	LessonAgreementRow,
	| 'id'
	| 'start_date'
	| 'end_date'
	| 'is_active'
	| 'student_user_id'
	| 'lesson_type_id'
	| 'scheduled_class_id'
	| 'offering_option_id'
	| 'price_youth_cents'
	| 'price_adult_cents'
	| 'notes'
> &
	ClassTimetableFields;

/** Agreement fields for table display (base + created_at, notes, teacher_user_id) */
type LessonAgreementTableFields = LessonAgreementBaseFields &
	Pick<
		LessonAgreementRow,
		| 'created_at'
		| 'notes'
		| 'stripe_schedule_id'
		| 'commitment_end'
		| 'cancellation_requested_at'
		| 'cancellation_effective_date'
	> & {
		/** From get_lesson_agreements_paginated; list status for staff, student, or agreement teacher. */
		subscription_status?: string | null;
		max_participants?: number;
	};

/** Form state for lesson type create/edit (nullable DB fields as string) */
export type LessonTypeFormState = Pick<LessonTypeRow, 'name' | 'icon' | 'color' | 'is_active'> & {
	description: string;
	cost_center: string;
};

/** Form row for editing one offering_option (id optional for new; numeric fields as string for inputs) */
export type OfferingOptionFormRow = {
	id?: string;
	duration_minutes: string;
	frequency: LessonFrequency;
	price_youth: string;
	price_adult: string;
};

/** Offering option row for selects; tariff cents drive age-based agreement prices. */
export type OfferingOptionSnapshot = Pick<
	OfferingOptionRow,
	'id' | 'offering_id' | 'duration_minutes' | 'frequency' | 'price_youth_cents' | 'price_adult_cents'
>;

// ======== Wizard Step Types ========

export interface WizardTeacherInfo {
	id: string;
	userId: string;
	firstName: string | null;
	lastName: string | null;
	email: string | null;
	avatarUrl: string | null;
}

export interface WizardLessonTypeInfo {
	id: string;
	name: string;
	icon: string | null;
	color: string | null;
	frequency: LessonFrequency;
	duration_minutes: number;
	price_youth_cents: number;
	price_adult_cents: number;
}

// ======== End Wizard Step Types ========

/**
 * Raw shape from lesson_agreements select with class, lesson_types, and teachers joins.
 */
export type LessonAgreementQuery = LessonAgreementBaseFields & {
	lesson_types: LessonTypeJoined | LessonTypeJoined[] | null;
	scheduled_classes:
		| (ClassTimetableFields & Pick<ScheduledClassRow, 'id' | 'max_participants' | 'class_status' | 'offering_id'>)
		| (ClassTimetableFields & Pick<ScheduledClassRow, 'id' | 'max_participants' | 'class_status' | 'offering_id'>)[]
		| null;
};

export type LessonAgreementWithStudent = LessonAgreementBaseFields & {
	profiles: Pick<User, 'first_name' | 'last_name' | 'email'> | null;
	lesson_types: LessonTypeJoined;
};

export type AgendaLessonAgreement = LessonAgreementWithStudent & {
	teacherUserId?: string;
	teacherProfile?: Pick<User, 'first_name' | 'last_name' | 'email'> | null;
};

export type LessonAgreementWithTeacher = Pick<
	LessonAgreementRow,
	'id' | 'start_date' | 'end_date' | 'is_active' | 'notes' | 'price_youth_cents' | 'price_adult_cents'
> &
	ClassTimetableFields & {
		teacher: Pick<User, 'first_name' | 'last_name' | 'avatar_url' | 'email' | 'phone_number'>;
		lesson_type: LessonTypeDisplayFields;
	};

export type AgreementTableRow = LessonAgreementTableFields & {
	student: Pick<User, 'first_name' | 'last_name' | 'avatar_url' | 'email'> & {
		date_of_birth?: string | null;
	};
	teacher: Pick<User, 'first_name' | 'last_name' | 'avatar_url' | 'email'>;
	lesson_type: LessonTypeDisplayFields;
};

type PaginatedAgreementProfile = {
	user_id: string;
	email: string | null;
	first_name: string;
	last_name: string;
	avatar_url: string | null;
	display_name: string;
};

export type PaginatedAgreementRow = {
	id: string;
	student_user_id: string;
	teacher_user_id: string;
	lesson_type_id: string;
	scheduled_class_id: string;
	offering_option_id: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	price_youth_cents: number;
	price_adult_cents: number;
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
	is_active: boolean;
	notes: string | null;
	created_at: string;
	updated_at: string;
	subscription_status: string | null;
	student: PaginatedAgreementProfile;
	teacher: PaginatedAgreementProfile;
	lesson_type: LessonTypeDisplayFields;
};

/** UI label derived from class max seats. */
export function classCapacityLabel(maxParticipants: number): string {
	if (maxParticipants <= 1) return '1-op-1';
	if (maxParticipants === 2) return 'Duo';
	return 'Groep';
}
