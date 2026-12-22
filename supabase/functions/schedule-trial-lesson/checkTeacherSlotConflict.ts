import type { SupabaseClient } from '@supabase/supabase-js';
import {
	agendaEventMayTouchDate,
	agendaEventOccursOnDate,
} from '../../../src/lib/agenda/agendaEventOccurrenceHelpers.ts';
import { timeRangesOverlap, timeToMinutes } from '../../../src/lib/time/time-range.ts';
import {
	type OccupyingScheduledClass,
	scheduledClassOverlapsSlot,
	TEACHER_OCCUPYING_CLASS_STATUSES,
} from '../_shared/classes/scheduledClassOccupancyHelpers.ts';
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
	source_type?: string | null;
	source_id?: string | null;
}

interface TrialLessonForConflictCheck {
	scheduled_date: string;
	scheduled_start_time: string;
	duration_minutes: number;
	cancelled_at: string | null;
}

type ConflictLookupResult<T> = { ok: true; data: T } | { ok: false };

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

/** True when any agenda event, trial, or occupying class fills the proposed teacher slot. */
export function isTeacherSlotTaken(
	dateStr: string,
	startTime: string,
	endTime: string,
	agendaEvents: AgendaEventForConflictCheck[],
	trials: TrialLessonForConflictCheck[],
	scheduledClasses: OccupyingScheduledClass[] = [],
	ignoreClassId: string | null = null,
): boolean {
	const slotStart = timeToMinutes(startTime);
	const slotEnd = timeToMinutes(endTime);
	if (slotStart === null || slotEnd === null) return false;

	const ignoredAgenda = (event: AgendaEventForConflictCheck) =>
		Boolean(ignoreClassId && event.source_type === 'scheduled_class' && event.source_id === ignoreClassId);
	if (
		agendaEvents.some(
			(event) => !ignoredAgenda(event) && agendaEventOverlapsSlot(event, dateStr, slotStart, slotEnd),
		)
	) {
		return true;
	}
	if (trials.some((trial) => trialOverlapsSlot(trial, dateStr, slotStart, slotEnd))) return true;
	return scheduledClasses.some(
		(scheduledClass) =>
			scheduledClass.id !== ignoreClassId &&
			scheduledClassOverlapsSlot(scheduledClass, dateStr, slotStart, slotEnd),
	);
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
			'start_date, end_date, start_time, end_time, is_all_day, recurring, recurring_frequency, recurring_end_date, source_type, source_id',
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

async function fetchTeacherClassesForConflict(
	admin: SupabaseClient,
	teacherUserId: string,
): Promise<ConflictLookupResult<OccupyingScheduledClass[]>> {
	const { data, error } = await admin
		.from('scheduled_classes')
		.select('id, day_of_week, start_time, start_date, end_date, duration_minutes, class_status')
		.eq('teacher_user_id', teacherUserId)
		.in('class_status', [...TEACHER_OCCUPYING_CLASS_STATUSES]);
	if (error) {
		console.error('scheduled_classes conflict lookup', error);
		return { ok: false };
	}
	return { ok: true, data: (data ?? []) as OccupyingScheduledClass[] };
}

/** Returns a 409/500 response when the teacher slot is taken or lookup fails; otherwise null. */
export async function checkTeacherSlotConflictResponse(
	admin: SupabaseClient,
	input: {
		teacherUserId: string;
		scheduledDate: string;
		scheduledStartTime: string;
		endTime: string;
		scheduledClassId?: string | null;
	},
): Promise<Response | null> {
	const [agendaEvents, trials, scheduledClasses] = await Promise.all([
		fetchTeacherAgendaEventsForConflict(admin, input.teacherUserId, input.scheduledDate),
		fetchTeacherTrialsForConflict(admin, input.teacherUserId, input.scheduledDate),
		fetchTeacherClassesForConflict(admin, input.teacherUserId),
	]);

	if (!agendaEvents.ok || !trials.ok || !scheduledClasses.ok) {
		return jsonResponse(500, { error: 'Kon beschikbaarheid van de docent niet controleren' });
	}

	if (
		!isTeacherSlotTaken(
			input.scheduledDate,
			input.scheduledStartTime,
			input.endTime,
			agendaEvents.data,
			trials.data,
			scheduledClasses.data,
			input.scheduledClassId ?? null,
		)
	) {
		return null;
	}

	return jsonResponse(409, buildSlotUnavailableResponsePayload());
}
