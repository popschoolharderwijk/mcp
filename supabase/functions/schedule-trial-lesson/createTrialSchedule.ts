import type { SupabaseClient } from '@supabase/supabase-js';
import { jsonResponse } from '../_shared/http/http.ts';
import { checkTeacherSlotConflictResponse } from './checkTeacherSlotConflict.ts';
import {
	buildTrialParticipantRows,
	buildTrialScheduleSuccessResult,
	resolveTrialLessonTypeMeta,
} from './createTrialScheduleHelpers.ts';
import { buildTrialAgendaEventInsertRow, buildTrialLessonInsertRow } from './trialSchedulePayloadHelpers.ts';
import type { Body, ResolvedStudentData } from './types.ts';

interface TrialScheduleResult {
	trialId: string;
	agendaEventId: string;
	lessonTypeName: string;
}

interface CreateTrialScheduleArgs {
	signupRequestId: string;
	studentUserId: string;
	lessonTypeId: string;
	lessonFormId: string | null;
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
	endTime: string;
	studentFirstName: string;
	studentLastName: string;
	createdByUserId: string;
}

async function insertTrialLesson(
	admin: SupabaseClient,
	body: Body,
	args: CreateTrialScheduleArgs,
): Promise<{ ok: true; trialId: string } | { ok: false; response: Response }> {
	const { data, error } = await admin
		.from('trial_lessons')
		.insert(
			buildTrialLessonInsertRow(body, {
				signupRequestId: args.signupRequestId,
				studentUserId: args.studentUserId,
				lessonTypeId: args.lessonTypeId,
				lessonFormId: args.lessonFormId,
				lessonFormOptionId: args.lessonFormOptionId,
				scheduledClassId: args.scheduledClassId,
				createdByUserId: args.createdByUserId,
			}),
		)
		.select('id')
		.single();
	if (error || !data) {
		console.error('trial insert', error);
		return { ok: false, response: jsonResponse(500, { error: 'Kon proefles niet aanmaken' }) };
	}
	return { ok: true, trialId: data.id };
}

async function rollbackTrialLesson(admin: SupabaseClient, trialId: string): Promise<void> {
	await admin.from('trial_lessons').delete().eq('id', trialId);
}

async function insertTrialAgendaEvent(
	admin: SupabaseClient,
	body: Body,
	args: CreateTrialScheduleArgs,
	trialId: string,
): Promise<{ ok: true; agendaEventId: string; lessonTypeName: string } | { ok: false; response: Response }> {
	const { data: lessonType } = await admin
		.from('lesson_types')
		.select('name, color')
		.eq('id', args.lessonTypeId)
		.maybeSingle();
	const { lessonTypeName, lessonTypeColor } = resolveTrialLessonTypeMeta(lessonType);

	const { data, error } = await admin
		.from('agenda_events')
		.insert(
			buildTrialAgendaEventInsertRow(body, {
				trialId,
				endTime: args.endTime,
				lessonTypeColor,
				studentFirstName: args.studentFirstName,
				studentLastName: args.studentLastName,
				createdByUserId: args.createdByUserId,
			}),
		)
		.select('id')
		.single();

	if (error || !data) {
		console.error('agenda insert', error);
		await rollbackTrialLesson(admin, trialId);
		return { ok: false, response: jsonResponse(500, { error: 'Kon agenda-event niet aanmaken' }) };
	}

	return { ok: true, agendaEventId: data.id, lessonTypeName };
}

async function linkTrialSchedule(
	admin: SupabaseClient,
	body: Body,
	args: CreateTrialScheduleArgs,
	trialId: string,
	agendaEventId: string,
): Promise<void> {
	await admin
		.from('agenda_participants')
		.insert(buildTrialParticipantRows(agendaEventId, body.teacher_user_id, args.studentUserId));
	await admin.from('trial_lessons').update({ agenda_event_id: agendaEventId }).eq('id', trialId);
}

async function createTrialSchedule(
	admin: SupabaseClient,
	body: Body,
	args: CreateTrialScheduleArgs,
): Promise<{ ok: true; result: TrialScheduleResult } | { ok: false; response: Response }> {
	const conflictResponse = await checkTeacherSlotConflictResponse(admin, {
		teacherUserId: body.teacher_user_id,
		scheduledDate: body.scheduled_date,
		scheduledStartTime: body.scheduled_start_time,
		endTime: args.endTime,
		scheduledClassId: args.scheduledClassId,
	});
	if (conflictResponse) return { ok: false, response: conflictResponse };

	const trialInserted = await insertTrialLesson(admin, body, args);
	if (!trialInserted.ok) return trialInserted;

	const agendaInserted = await insertTrialAgendaEvent(admin, body, args, trialInserted.trialId);
	if (!agendaInserted.ok) return agendaInserted;

	await linkTrialSchedule(admin, body, args, trialInserted.trialId, agendaInserted.agendaEventId);
	return {
		ok: true,
		result: buildTrialScheduleSuccessResult(
			trialInserted.trialId,
			agendaInserted.agendaEventId,
			agendaInserted.lessonTypeName,
		),
	};
}

export async function markSignupScheduled(
	admin: SupabaseClient,
	signupReq: { id: string } | null,
	notes: string | null = null,
): Promise<void> {
	if (!signupReq) return;
	const update: { status: 'trial_scheduled'; notes?: string } = { status: 'trial_scheduled' };
	if (notes != null) update.notes = notes;
	await admin.from('lesson_signup_requests').update(update).eq('id', signupReq.id);
}

async function hasActiveTrialForSignup(admin: SupabaseClient, signupRequestId: string): Promise<boolean> {
	const { data } = await admin
		.from('trial_lessons')
		.select('id')
		.eq('signup_request_id', signupRequestId)
		.is('cancelled_at', null)
		.maybeSingle();
	return data != null;
}

async function createSignupRequestForLooseTrial(
	admin: SupabaseClient,
	resolved: ResolvedStudentData,
): Promise<{ ok: true; signupRequestId: string } | { ok: false; response: Response }> {
	if (!resolved.studentDob?.trim()) {
		return { ok: false, response: jsonResponse(400, { error: 'Geboortedatum is verplicht' }) };
	}
	if (!resolved.lessonFormId) {
		return { ok: false, response: jsonResponse(400, { error: 'Lesvorm is verplicht' }) };
	}

	const { data, error } = await admin
		.from('lesson_signup_requests')
		.insert({
			lesson_type_id: resolved.lessonTypeId,
			lesson_form_id: resolved.lessonFormId,
			lesson_form_option_id: resolved.lessonFormOptionId,
			scheduled_class_id: resolved.scheduledClassId,
			first_name: resolved.studentFirstName,
			last_name: resolved.studentLastName,
			email: resolved.studentEmail.trim().toLowerCase(),
			phone_number: resolved.studentPhone,
			date_of_birth: resolved.studentDob,
			parent_name: resolved.parentName,
			parent_email: resolved.parentEmail,
			parent_phone_number: resolved.parentPhone,
			notes: resolved.notes,
			status: 'trial_scheduled',
			signup_source: 'staff',
		})
		.select('id')
		.single();

	if (error || !data) {
		console.error('signup insert for loose trial', error);
		return { ok: false, response: jsonResponse(500, { error: 'Kon aanmelding voor proefles niet aanmaken' }) };
	}

	return { ok: true, signupRequestId: data.id };
}

export async function resolveSignupRequestIdForTrial(
	admin: SupabaseClient,
	resolved: ResolvedStudentData,
): Promise<{ ok: true; signupRequestId: string } | { ok: false; response: Response }> {
	if (resolved.signupReq) {
		const active = await hasActiveTrialForSignup(admin, resolved.signupReq.id);
		if (active) {
			return {
				ok: false,
				response: jsonResponse(409, { error: 'Er is al een actieve proefles voor deze aanmelding' }),
			};
		}
		return { ok: true, signupRequestId: resolved.signupReq.id };
	}

	return createSignupRequestForLooseTrial(admin, resolved);
}

/** Deletes a staff-created loose signup when trial scheduling fails after insert. */
export async function rollbackLooseSignupIfNeeded(
	admin: SupabaseClient,
	hadExistingSignup: boolean,
	signupRequestId: string,
): Promise<void> {
	if (hadExistingSignup) return;
	await admin.from('lesson_signup_requests').delete().eq('id', signupRequestId);
}

export async function createTrialScheduleOrRollbackLooseSignup(
	admin: SupabaseClient,
	body: Body,
	args: CreateTrialScheduleArgs,
	hadExistingSignup: boolean,
): Promise<{ ok: true; result: TrialScheduleResult } | { ok: false; response: Response }> {
	const scheduled = await createTrialSchedule(admin, body, args);
	if (!scheduled.ok) {
		await rollbackLooseSignupIfNeeded(admin, hadExistingSignup, args.signupRequestId);
	}
	return scheduled;
}
