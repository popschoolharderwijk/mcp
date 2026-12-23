import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { beginAuthenticatedPostRequest, jsonResponse } from '../_shared/http/http.ts';
import { ensureStudentUser } from '../_shared/signup/ensureStudentUser.ts';
import {
	createTrialScheduleOrRollbackLooseSignup,
	markSignupScheduled,
	resolveSignupRequestIdForTrial,
} from './createTrialSchedule.ts';
import { resolveStudentData } from './resolveStudentData.ts';
import { requireScheduleTrialLessonAccess, runScheduleTrialLessonSafely } from './scheduleTrialLessonAccess.ts';
import { buildScheduleTrialLessonSuccessPayload } from './scheduleTrialLessonHelpers.ts';
import { sendTrialNotifications } from './sendTrialNotifications.ts';
import type { Body } from './types.ts';
import { computeEndTime, validateScheduleBody, validateStudentData } from './validation.ts';

type ResolvedStudent = Extract<Awaited<ReturnType<typeof resolveStudentData>>, { ok: true }>['data'];

async function ensureStudentAndSignupForTrial(
	admin: SupabaseClient,
	resolved: ResolvedStudent,
): Promise<{ ok: true; studentUserId: string; signupRequestId: string } | { ok: false; response: Response }> {
	const ensured = await ensureStudentUser(
		admin,
		{
			email: resolved.studentEmail,
			first_name: resolved.studentFirstName,
			last_name: resolved.studentLastName,
			phone_number: resolved.studentPhone,
			date_of_birth: resolved.studentDob,
			parent_name: resolved.parentName,
			parent_email: resolved.parentEmail,
			parent_phone_number: resolved.parentPhone,
		},
		{ requireExistingStudent: true },
	);
	if (!ensured.ok) return ensured;

	const signupResolved = await resolveSignupRequestIdForTrial(admin, resolved);
	if (!signupResolved.ok) return signupResolved;

	return {
		ok: true,
		studentUserId: ensured.studentUserId,
		signupRequestId: signupResolved.signupRequestId,
	};
}

async function scheduleTrialLessonForStudent(
	admin: SupabaseClient,
	req: Request,
	body: Body,
	resolved: ResolvedStudent,
	createdByUserId: string,
): Promise<Response> {
	const prepared = await ensureStudentAndSignupForTrial(admin, resolved);
	if (!prepared.ok) return prepared.response;

	const endTime = computeEndTime(body.scheduled_start_time, body.duration_minutes);
	const scheduled = await createTrialScheduleOrRollbackLooseSignup(
		admin,
		body,
		{
			signupRequestId: prepared.signupRequestId,
			studentUserId: prepared.studentUserId,
			lessonTypeId: resolved.lessonTypeId,
			lessonFormId: resolved.lessonFormId,
			lessonFormOptionId: resolved.lessonFormOptionId,
			scheduledClassId: resolved.scheduledClassId,
			endTime,
			studentFirstName: resolved.studentFirstName,
			studentLastName: resolved.studentLastName,
			createdByUserId,
		},
		Boolean(resolved.signupReq),
	);
	if (!scheduled.ok) return scheduled.response;

	// Loose trials already insert signup as trial_scheduled; existing signups flip here.
	if (resolved.signupReq) {
		await markSignupScheduled(admin, { id: prepared.signupRequestId }, resolved.notes);
	}
	await sendTrialNotifications(admin, req, body, {
		studentFirstName: resolved.studentFirstName,
		studentLastName: resolved.studentLastName,
		studentEmail: resolved.studentEmail,
		parentEmail: resolved.parentEmail,
		lessonTypeName: scheduled.result.lessonTypeName,
		teacherUserId: body.teacher_user_id,
	});

	return jsonResponse(
		200,
		buildScheduleTrialLessonSuccessPayload({
			trialId: scheduled.result.trialId,
			studentUserId: prepared.studentUserId,
			agendaEventId: scheduled.result.agendaEventId,
		}),
	);
}

async function executeScheduleTrialLesson(authHeader: string, body: Body, req: Request): Promise<Response> {
	const access = await requireScheduleTrialLessonAccess(authHeader);
	if (!access.ok) return access.response;

	const resolved = await resolveStudentData(access.admin, body);
	if (!resolved.ok) return resolved.response;

	const studentValidation = validateStudentData(
		resolved.data.studentEmail,
		resolved.data.lessonTypeId,
		resolved.data.studentFirstName,
		resolved.data.studentLastName,
	);
	if (studentValidation) return studentValidation;

	return runScheduleTrialLessonSafely(() =>
		scheduleTrialLessonForStudent(access.admin, req, body, resolved.data, access.callerUserId),
	);
}

export async function handleScheduleTrialLesson(req: Request): Promise<Response> {
	const begun = await beginAuthenticatedPostRequest<Body>(req);
	if (!begun.ok) return begun.response;

	const validationError = validateScheduleBody(begun.body);
	if (validationError) return validationError;

	return executeScheduleTrialLesson(begun.authHeader, begun.body, req);
}
