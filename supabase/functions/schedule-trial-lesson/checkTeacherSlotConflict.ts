import type { SupabaseClient } from '@supabase/supabase-js';
import {
	agendaEventMayTouchDate,
	agendaEventOccursOnDate,
} from '../../../src/lib/agenda/agendaEventOccurrenceHelpers.ts';
import { jsonResponse } from '../_shared/http/http.ts';

const SLOT_UNAVAILABLE_CODE = 'slot_unavailable';
const SLOT_UNAVAILABLE_ERROR = 'Dit tijdslot is niet meer beschikbaar';

export interface AgendaEventForConflictCheck {
	start_date: string;
	end_date: string | null;
	start_time: string;
	end_time: string | null;
	is_all_day: boolean;
	recurring: boolean;
	recurring_frequency: string | null;
	recurring_end_date: string | null;
}

interface TrialLessonForConflictCheck {
	scheduled_date: string;
	scheduled_start_time: string;
	duration_minutes: number;
	cancelled_at: string | null;
}

interface AgreementForConflictCheck {
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
	duration_minutes: number;
}

type ConflictLookupResult<T> = { ok: true; data: T } | { ok: false };

function timeToMinutes(timeStr: string): number | null {
	const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(timeStr);
	if (!match) return null;
	return Number(match[1]) * 60 + Number(match[2]);
}

function timeRangesOverlap(start1: number, end1: number, start2: number, end2: number): boolean {
	return start1 < end2 && start2 < end1;
}

function agendaEventOverlapsSlot(
	event: AgendaEventForConflictCheck,
	dateStr: string,
	slotStartMin: number,
	slotEndMin: number,
): boolean {
	if (!agendaEventOccursOnDate(event, dateStr)) return false;
	if (event.is_all_day) return true;
	const eventStart = timeToMinutes(event.start_time);
	const eventEnd = event.end_time ? timeToMinutes(event.end_time) : null;
	if (eventStart === null || eventEnd === null) return false;
	return timeRangesOverlap(slotStartMin, slotEndMin, eventStart, eventEnd);
}

function trialOverlapsSlot(
	trial: TrialLessonForConflictCheck,
	dateStr: string,
	slotStartMin: number,
	slotEndMin: number,
): boolean {
	if (trial.cancelled_at != null) return false;
	if (trial.scheduled_date !== dateStr) return false;
	const trialStart = timeToMinutes(trial.scheduled_start_time);
	if (trialStart === null) return false;
	return timeRangesOverlap(slotStartMin, slotEndMin, trialStart, trialStart + trial.duration_minutes);
}

function agreementOverlapsSlot(
	agreement: AgreementForConflictCheck,
	dateStr: string,
	dayOfWeek: number,
	slotStartMin: number,
	slotEndMin: number,
): boolean {
	if (agreement.day_of_week !== dayOfWeek) return false;
	if (dateStr < agreement.start_date) return false;
	if (agreement.end_date !== null && dateStr > agreement.end_date) return false;
	const agreementStart = timeToMinutes(agreement.start_time);
	if (agreementStart === null) return false;
	return timeRangesOverlap(slotStartMin, slotEndMin, agreementStart, agreementStart + agreement.duration_minutes);
}

function dayOfWeekFromDateStr(dateStr: string): number {
	return new Date(`${dateStr}T12:00:00`).getDay();
}

/** True when any agenda event, trial, or agreement occupies the proposed teacher slot. */
export function isTeacherSlotTaken(
	dateStr: string,
	startTime: string,
	endTime: string,
	agendaEvents: AgendaEventForConflictCheck[],
	trials: TrialLessonForConflictCheck[],
	agreements: AgreementForConflictCheck[] = [],
): boolean {
	const slotStart = timeToMinutes(startTime);
	const slotEnd = timeToMinutes(endTime);
	if (slotStart === null || slotEnd === null) return false;
	const dayOfWeek = dayOfWeekFromDateStr(dateStr);

	for (const event of agendaEvents) {
		if (agendaEventOverlapsSlot(event, dateStr, slotStart, slotEnd)) return true;
	}
	for (const trial of trials) {
		if (trialOverlapsSlot(trial, dateStr, slotStart, slotEnd)) return true;
	}
	for (const agreement of agreements) {
		if (agreementOverlapsSlot(agreement, dateStr, dayOfWeek, slotStart, slotEnd)) return true;
	}
	return false;
}

export function participantEventIds(participants: { event_id: string }[] | null | undefined): string[] {
	return [...new Set((participants ?? []).map((row) => row.event_id))];
}

function buildSlotUnavailableResponsePayload() {
	return { error: SLOT_UNAVAILABLE_ERROR, code: SLOT_UNAVAILABLE_CODE };
}

async function fetchTeacherAgendaEventsForConflict(
	admin: SupabaseClient,
	teacherUserId: string,
	scheduledDate: string,
): Promise<ConflictLookupResult<AgendaEventForConflictCheck[]>> {
	const { data: participants, error: participantError } = await admin
		.from('agenda_participants')
		.select('event_id')
		.eq('user_id', teacherUserId);
	if (participantError) {
		console.error('agenda_participants conflict lookup', participantError);
		return { ok: false };
	}

	const eventIds = participantEventIds(participants);
	if (eventIds.length === 0) return { ok: true, data: [] };

	const { data: events, error: eventsError } = await admin
		.from('agenda_events')
		.select(
			'start_date, end_date, start_time, end_time, is_all_day, recurring, recurring_frequency, recurring_end_date',
		)
		.in('id', eventIds)
		.lte('start_date', scheduledDate);
	if (eventsError) {
		console.error('agenda_events conflict lookup', eventsError);
		return { ok: false };
	}
	const rows = (events ?? []) as AgendaEventForConflictCheck[];
	return { ok: true, data: rows.filter((event) => agendaEventMayTouchDate(event, scheduledDate)) };
}

async function fetchTeacherTrialsForConflict(
	admin: SupabaseClient,
	teacherUserId: string,
	scheduledDate: string,
): Promise<ConflictLookupResult<TrialLessonForConflictCheck[]>> {
	const { data, error } = await admin
		.from('trial_lessons')
		.select('scheduled_date, scheduled_start_time, duration_minutes, cancelled_at')
		.eq('teacher_user_id', teacherUserId)
		.eq('scheduled_date', scheduledDate);
	if (error) {
		console.error('trial_lessons conflict lookup', error);
		return { ok: false };
	}
	return { ok: true, data: (data ?? []) as TrialLessonForConflictCheck[] };
}

async function fetchTeacherAgreementsForConflict(
	admin: SupabaseClient,
	teacherUserId: string,
	scheduledDate: string,
): Promise<ConflictLookupResult<AgreementForConflictCheck[]>> {
	const { data, error } = await admin
		.from('lesson_agreements')
		.select('day_of_week, start_time, start_date, end_date, duration_minutes')
		.eq('teacher_user_id', teacherUserId)
		.eq('is_active', true)
		.lte('start_date', scheduledDate);
	if (error) {
		console.error('lesson_agreements conflict lookup', error);
		return { ok: false };
	}
	return { ok: true, data: (data ?? []) as AgreementForConflictCheck[] };
}

/** Returns a 409/500 response when the teacher slot is taken or lookup fails; otherwise null. */
export async function checkTeacherSlotConflictResponse(
	admin: SupabaseClient,
	input: {
		teacherUserId: string;
		scheduledDate: string;
		scheduledStartTime: string;
		endTime: string;
	},
): Promise<Response | null> {
	const [agendaEvents, trials, agreements] = await Promise.all([
		fetchTeacherAgendaEventsForConflict(admin, input.teacherUserId, input.scheduledDate),
		fetchTeacherTrialsForConflict(admin, input.teacherUserId, input.scheduledDate),
		fetchTeacherAgreementsForConflict(admin, input.teacherUserId, input.scheduledDate),
	]);

	if (!agendaEvents.ok || !trials.ok || !agreements.ok) {
		return jsonResponse(500, { error: 'Kon beschikbaarheid van de docent niet controleren' });
	}

	if (
		!isTeacherSlotTaken(
			input.scheduledDate,
			input.scheduledStartTime,
			input.endTime,
			agendaEvents.data,
			trials.data,
			agreements.data,
		)
	) {
		return null;
	}

	return jsonResponse(409, buildSlotUnavailableResponsePayload());
}
