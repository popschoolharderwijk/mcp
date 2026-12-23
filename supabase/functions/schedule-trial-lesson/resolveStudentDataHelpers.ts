import { normalizeTrialLessonNotes } from './trialSchedulePayloadHelpers.ts';
import type { Body, ResolvedStudentData, SignupRequestRow } from './types.ts';

const ELIGIBLE_SIGNUP_STATUSES = ['pending'] as const;

export function isSignupRequestEligibleForTrialScheduling(status: string): boolean {
	return ELIGIBLE_SIGNUP_STATUSES.includes(status as (typeof ELIGIBLE_SIGNUP_STATUSES)[number]);
}

type PartialResolvedStudentData = {
	studentEmail: string | null;
	studentFirstName: string | null;
	studentLastName: string | null;
	studentPhone: string | null;
	studentDob: string | null;
	parentName: string | null;
	parentEmail: string | null;
	parentPhone: string | null;
	lessonTypeId: string | null;
	lessonFormId: string | null;
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
	notes: string | null;
	signupReq: null;
};

export function fromSignupRequest(req: SignupRequestRow, body: Body): ResolvedStudentData {
	return {
		studentEmail: req.email,
		studentFirstName: req.first_name,
		studentLastName: req.last_name,
		studentPhone: req.phone_number ?? null,
		studentDob: req.date_of_birth,
		parentName: req.parent_name ?? null,
		parentEmail: req.parent_email ?? null,
		parentPhone: req.parent_phone_number ?? null,
		lessonTypeId: body.lesson_type_id ?? req.lesson_type_id,
		lessonFormId: body.lesson_form_id !== undefined ? body.lesson_form_id : req.lesson_form_id,
		lessonFormOptionId:
			body.lesson_form_option_id !== undefined ? body.lesson_form_option_id : (req.lesson_form_option_id ?? null),
		scheduledClassId:
			body.scheduled_class_id !== undefined ? body.scheduled_class_id : (req.scheduled_class_id ?? null),
		notes: normalizeTrialLessonNotes(body.notes),
		signupReq: { id: req.id, status: req.status },
	};
}

export function fromRequestBody(body: Body): PartialResolvedStudentData {
	return {
		studentEmail: body.student_email?.trim().toLowerCase() ?? null,
		studentFirstName: body.student_first_name?.trim() ?? null,
		studentLastName: body.student_last_name?.trim() ?? null,
		studentPhone: body.student_phone_number?.trim() || null,
		studentDob: body.student_date_of_birth || null,
		parentName: body.parent_name?.trim() || null,
		parentEmail: body.parent_email?.trim().toLowerCase() || null,
		parentPhone: body.parent_phone_number?.trim() || null,
		lessonTypeId: body.lesson_type_id ?? null,
		lessonFormId: body.lesson_form_id ?? null,
		lessonFormOptionId: body.lesson_form_option_id ?? null,
		scheduledClassId: body.scheduled_class_id ?? null,
		notes: normalizeTrialLessonNotes(body.notes),
		signupReq: null,
	};
}
