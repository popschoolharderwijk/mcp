import {
	type AvailabilitySlot,
	type ExistingAgendaEventForSlot,
	type ExistingAgreementForSlot,
	type ExistingTrialLessonForSlot,
	type FreeSlotForTeacher,
	getFreeSlotsAcrossTeachers,
} from '@/lib/agreementSlots';
import { getDayNameFromDbIndex } from '@/lib/date/day-index';
import { APP_SETTINGS_BOOTSTRAP } from '@/lib/settings/appSettingsDefaults';
import type { TrialLessonsSetting } from '@/lib/settings/appSettingsTypes';

const SCHEDULE_TRIAL_SLOT_UNAVAILABLE_CODE = 'slot_unavailable';
const SCHEDULE_TRIAL_SLOT_UNAVAILABLE_ERROR = 'Dit tijdslot is niet meer beschikbaar';

export function todayPlus(days: number): string {
	const d = new Date();
	d.setDate(d.getDate() + days);
	return d.toISOString().slice(0, 10);
}

export function formatTrialLessonDateHeader(dateStr: string): string {
	const d = new Date(`${dateStr}T12:00:00`);
	return `${getDayNameFromDbIndex(d.getDay()).toLowerCase()} ${d.getDate()} ${d.toLocaleString('nl-NL', { month: 'long' })}`;
}

/** Prefill when opening the schedule-trial dialog from a signup request. */
export interface ScheduleTrialLessonSignupRequestPrefill {
	id: string;
	first_name: string;
	last_name: string;
	email: string;
	student_user_id: string | null;
	avatar_url: string | null;
	lesson_type_id: string;
	lesson_form_option_id: string | null;
	lesson_type_name: string | null;
	notes: string | null;
}

interface ScheduleTrialLessonFormInput {
	signupRequestId: string | null | undefined;
	lessonTypeId: string | null | undefined;
	lessonFormOptionId: string | null | undefined;
	teacherUserId: string;
	scheduledDate: string;
	scheduledStartTime: string;
	durationMinutes: number;
	notes: string;
	studentEmail: string;
	studentFirstName: string;
	studentLastName: string;
	studentDateOfBirth: string | null;
	hasSignupRequest: boolean;
}

export function buildScheduleTrialLessonPayload(input: ScheduleTrialLessonFormInput) {
	return {
		signup_request_id: input.signupRequestId ?? null,
		teacher_user_id: input.teacherUserId,
		lesson_type_id: input.lessonTypeId ?? null,
		lesson_form_option_id: input.lessonFormOptionId ?? null,
		scheduled_date: input.scheduledDate,
		scheduled_start_time: input.scheduledStartTime,
		duration_minutes: input.durationMinutes,
		notes: input.notes || null,
		student_email: input.hasSignupRequest ? undefined : input.studentEmail,
		student_first_name: input.hasSignupRequest ? undefined : input.studentFirstName,
		student_last_name: input.hasSignupRequest ? undefined : input.studentLastName,
		student_date_of_birth: input.hasSignupRequest ? undefined : input.studentDateOfBirth || undefined,
	};
}

export function getScheduleTrialLessonErrorMessage(
	data: { error?: string } | null,
	errorMessage: string | undefined,
): string {
	return data?.error ?? errorMessage ?? 'Fout bij inplannen';
}

interface ScheduleTrialLessonInvokeFailure {
	message: string;
	slotUnavailable: boolean;
}

function readScheduleTrialLessonErrorBody(body: unknown): { error?: string; code?: string } | null {
	if (typeof body !== 'object' || body === null) return null;
	return body as { error?: string; code?: string };
}

function isScheduleTrialSlotUnavailable(body: { error?: string; code?: string }): boolean {
	return body.code === SCHEDULE_TRIAL_SLOT_UNAVAILABLE_CODE || body.error === SCHEDULE_TRIAL_SLOT_UNAVAILABLE_ERROR;
}

function failureFromErrorBody(body: { error?: string; code?: string } | null): ScheduleTrialLessonInvokeFailure | null {
	if (!body?.error) return null;
	return { message: body.error, slotUnavailable: isScheduleTrialSlotUnavailable(body) };
}

function invokeErrorFallbackMessage(error: unknown): string | undefined {
	if (error instanceof Error) return error.message;
	if (typeof error === 'object' && error !== null && 'message' in error) {
		const message = (error as { message: unknown }).message;
		if (typeof message === 'string') return message;
	}
	return undefined;
}

async function errorBodyFromInvokeError(error: unknown): Promise<{ error?: string; code?: string } | null> {
	if (typeof error !== 'object' || error === null || !('context' in error)) return null;
	const context = (error as { context?: { json?: () => Promise<unknown> } }).context;
	if (!context || typeof context.json !== 'function') return null;
	try {
		return readScheduleTrialLessonErrorBody(await context.json());
	} catch {
		return null;
	}
}

export async function resolveScheduleTrialLessonInvokeFailure(
	data: { error?: string; code?: string } | null,
	error: unknown,
): Promise<ScheduleTrialLessonInvokeFailure> {
	const fromData = failureFromErrorBody(readScheduleTrialLessonErrorBody(data));
	if (fromData) return fromData;

	const fromInvoke = failureFromErrorBody(await errorBodyFromInvokeError(error));
	if (fromInvoke) return fromInvoke;

	return {
		message: getScheduleTrialLessonErrorMessage(null, invokeErrorFallbackMessage(error)),
		slotUnavailable: false,
	};
}

export function canSubmitScheduleTrialLesson(input: {
	hasSignupRequest: boolean;
	lessonTypeId: string | null | undefined;
	selectedStudentUserId: string | null;
	studentDateOfBirth: string | null;
	selected: FreeSlotForTeacher | null;
}): boolean {
	if (!input.selected || !input.lessonTypeId) return false;
	if (input.hasSignupRequest) return true;
	if (!input.selectedStudentUserId) return false;
	return Boolean(input.studentDateOfBirth?.trim());
}

type ScheduleTrialSelectedStudentFields = {
	selectedStudentUserId: string | null;
	studentEmail: string;
	studentFirstName: string;
	studentLastName: string;
	studentDateOfBirth: string | null;
};

const EMPTY_SCHEDULE_TRIAL_STUDENT_FIELDS: ScheduleTrialSelectedStudentFields = {
	selectedStudentUserId: null,
	studentEmail: '',
	studentFirstName: '',
	studentLastName: '',
	studentDateOfBirth: null,
};

/** Map a picked user (or clear) into schedule-trial student form fields. */
export function scheduleTrialStudentFieldsFromUser(
	user: {
		user_id: string;
		email: string;
		first_name: string | null;
		last_name: string | null;
		date_of_birth?: string | null;
	} | null,
): ScheduleTrialSelectedStudentFields {
	if (!user) return EMPTY_SCHEDULE_TRIAL_STUDENT_FIELDS;
	return {
		selectedStudentUserId: user.user_id,
		studentEmail: user.email,
		studentFirstName: user.first_name ? user.first_name : '',
		studentLastName: user.last_name ? user.last_name : '',
		studentDateOfBirth: user.date_of_birth ? user.date_of_birth : null,
	};
}

interface ScheduleTrialLessonResetValues {
	studentEmail: string;
	studentFirstName: string;
	studentLastName: string;
	notes: string;
	lessonTypeId: string | null;
	fromDate: string;
	toDate: string;
	duration: number;
}

function trialLessonDefaultsFromSetting(trial: TrialLessonsSetting) {
	return {
		fromDate: todayPlus(1),
		toDate: todayPlus(trial.horizon_days),
		duration: trial.default_duration_minutes,
	};
}

export function getScheduleTrialLessonResetValues(
	signupRequest:
		| {
				email?: string;
				first_name?: string;
				last_name?: string;
				notes?: string | null;
				lesson_type_id?: string;
		  }
		| null
		| undefined,
	trial: TrialLessonsSetting = APP_SETTINGS_BOOTSTRAP.trial_lessons,
): ScheduleTrialLessonResetValues {
	const defaults = trialLessonDefaultsFromSetting(trial);
	return {
		studentEmail: signupRequest?.email ?? '',
		studentFirstName: signupRequest?.first_name ?? '',
		studentLastName: signupRequest?.last_name ?? '',
		notes: signupRequest?.notes ?? '',
		lessonTypeId: signupRequest?.lesson_type_id ?? null,
		fromDate: defaults.fromDate,
		toDate: defaults.toDate,
		duration: defaults.duration,
	};
}

export function groupFreeSlotsByDate(
	fromDate: string,
	toDate: string,
	duration: number,
	availabilityByTeacher: Map<string, AvailabilitySlot[]>,
	agreementsByTeacher: Map<string, ExistingAgreementForSlot[]>,
	trialsByTeacher: Map<string, ExistingTrialLessonForSlot[]>,
	agendaEventsByTeacher: Map<string, ExistingAgendaEventForSlot[]> = new Map(),
): Map<string, FreeSlotForTeacher[]> {
	const map = new Map<string, FreeSlotForTeacher[]>();
	if (!fromDate || !toDate || availabilityByTeacher.size === 0) return map;
	const start = new Date(`${fromDate}T12:00:00`);
	const end = new Date(`${toDate}T12:00:00`);
	if (end < start) return map;
	for (const slot of getFreeSlotsAcrossTeachers(
		start,
		end,
		availabilityByTeacher,
		agreementsByTeacher,
		trialsByTeacher,
		duration,
		agendaEventsByTeacher,
	)) {
		const arr = map.get(slot.date) ?? [];
		arr.push(slot);
		map.set(slot.date, arr);
	}
	return map;
}
