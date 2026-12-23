import type { Body } from './types.ts';

export function normalizeTrialLessonNotes(notes: string | null | undefined): string | null {
	const trimmed = notes?.trim();
	return trimmed ? trimmed : null;
}

export function buildTrialLessonInsertRow(
	body: Body,
	args: {
		signupRequestId: string;
		studentUserId: string;
		lessonTypeId: string;
		lessonFormId: string | null;
		lessonFormOptionId: string | null;
		scheduledClassId: string | null;
		createdByUserId: string;
	},
) {
	return {
		signup_request_id: args.signupRequestId,
		student_user_id: args.studentUserId,
		teacher_user_id: body.teacher_user_id,
		lesson_type_id: args.lessonTypeId,
		lesson_form_id: args.lessonFormId,
		lesson_form_option_id: args.lessonFormOptionId,
		scheduled_class_id: args.scheduledClassId,
		scheduled_date: body.scheduled_date,
		scheduled_start_time: body.scheduled_start_time,
		duration_minutes: body.duration_minutes,
		notes: normalizeTrialLessonNotes(body.notes),
		// Service-role insert has no auth.uid(); set_audit_fields only fills created_by when present.
		created_by: args.createdByUserId,
	};
}

export function buildTrialAgendaEventTitle(studentFirstName: string, studentLastName: string): string {
	return `${studentFirstName} ${studentLastName}`.trim();
}

export function buildTrialAgendaEventDescription(studentFirstName: string, studentLastName: string): string {
	return `Proefles voor ${studentFirstName} ${studentLastName}`;
}

export function buildTrialAgendaEventInsertRow(
	body: Body,
	args: {
		trialId: string;
		endTime: string;
		lessonTypeColor: string | null;
		studentFirstName: string;
		studentLastName: string;
		createdByUserId: string;
	},
) {
	return {
		title: buildTrialAgendaEventTitle(args.studentFirstName, args.studentLastName),
		description: buildTrialAgendaEventDescription(args.studentFirstName, args.studentLastName),
		owner_user_id: body.teacher_user_id,
		source_type: 'trial_lesson' as const,
		source_id: args.trialId,
		start_date: body.scheduled_date,
		start_time: body.scheduled_start_time,
		end_date: body.scheduled_date,
		end_time: args.endTime,
		is_all_day: false,
		recurring: false,
		color: args.lessonTypeColor,
		created_by: args.createdByUserId,
	};
}
