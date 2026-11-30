import type {
	AvailabilitySlot,
	ExistingAgendaEventForSlot,
	ExistingAgreementForSlot,
	ExistingTrialLessonForSlot,
} from '@/lib/agreementSlots';
import { agreementRoomNameFromJoin } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import type { TrialLessonSchedulingTeacher } from '@/lib/trial-lessons/loadTrialLessonSchedulingData';
import { mapTeacherInfoFromProfile } from '@/lib/trial-lessons/scheduleTrialLessonSlotHelpers';
import type { LessonFrequency } from '@/types/lesson-agreements';

export interface TeacherLessonTypeRow {
	teacher_user_id: string;
}

export interface TeacherRow {
	user_id: string;
}

export interface ProfileRow {
	user_id: string;
	first_name: string | null;
	last_name: string | null;
	avatar_url: string | null;
}

export interface AvailabilityRow {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	end_time: string;
	rooms?: { name: string } | { name: string }[] | null;
}

export interface AgreementRow {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
	duration_minutes: number;
	frequency: string;
}

export interface TrialRow {
	teacher_user_id: string;
	scheduled_date: string;
	scheduled_start_time: string;
	duration_minutes: number;
	status: string;
}

export function mapTeacherIdsFromLessonTypes(rows: TeacherLessonTypeRow[]): string[] {
	return rows.map((row) => row.teacher_user_id);
}

export function mapTeacherIdsFromTeachers(rows: TeacherRow[]): string[] {
	return rows.map((row) => row.user_id);
}

export function buildTeachersMap(profiles: ProfileRow[]): Map<string, TrialLessonSchedulingTeacher> {
	const teachers = new Map<string, TrialLessonSchedulingTeacher>();
	for (const profile of profiles) {
		teachers.set(profile.user_id, mapTeacherInfoFromProfile(profile));
	}
	return teachers;
}

export function groupAvailabilityByTeacher(slots: AvailabilityRow[]): Map<string, AvailabilitySlot[]> {
	const availabilityByTeacher = new Map<string, AvailabilitySlot[]>();
	for (const slot of slots) {
		const arr = availabilityByTeacher.get(slot.teacher_user_id) ?? [];
		arr.push({
			day_of_week: slot.day_of_week,
			start_time: slot.start_time,
			end_time: slot.end_time,
			room_name: agreementRoomNameFromJoin(slot.rooms ?? null),
		});
		availabilityByTeacher.set(slot.teacher_user_id, arr);
	}
	return availabilityByTeacher;
}

export function groupAgreementsByTeacher(
	agreements: AgreementRow[],
	fromDate: string,
): Map<string, ExistingAgreementForSlot[]> {
	const agreementsByTeacher = new Map<string, ExistingAgreementForSlot[]>();
	for (const agreement of agreements) {
		if (agreement.end_date !== null && agreement.end_date < fromDate) continue;
		const arr = agreementsByTeacher.get(agreement.teacher_user_id) ?? [];
		arr.push({
			day_of_week: agreement.day_of_week,
			start_time: agreement.start_time,
			start_date: agreement.start_date,
			end_date: agreement.end_date,
			duration_minutes: agreement.duration_minutes,
			frequency: agreement.frequency as LessonFrequency,
		});
		agreementsByTeacher.set(agreement.teacher_user_id, arr);
	}
	return agreementsByTeacher;
}

export function groupTrialsByTeacher(trials: TrialRow[]): Map<string, ExistingTrialLessonForSlot[]> {
	const trialsByTeacher = new Map<string, ExistingTrialLessonForSlot[]>();
	for (const trial of trials) {
		if (trial.status === 'cancelled') continue;
		const arr = trialsByTeacher.get(trial.teacher_user_id) ?? [];
		arr.push({
			teacher_user_id: trial.teacher_user_id,
			scheduled_date: trial.scheduled_date,
			scheduled_start_time: trial.scheduled_start_time,
			duration_minutes: trial.duration_minutes,
		});
		trialsByTeacher.set(trial.teacher_user_id, arr);
	}
	return trialsByTeacher;
}

export interface AgendaParticipantForScheduling {
	event_id: string;
	user_id: string;
}

export interface AgendaEventForScheduling {
	id: string;
	start_date: string;
	end_date: string | null;
	start_time: string;
	end_time: string | null;
	is_all_day: boolean;
	recurring: boolean;
	recurring_frequency: string | null;
	recurring_end_date: string | null;
	source_type: string;
}

const SCHEDULING_AGENDA_SOURCE_TYPES = new Set(['manual', 'project']);

/** Keep events whose range (or recurring series) intersects [fromDate, toDate]. */
export function agendaEventOverlapsSchedulingRange(
	event: Pick<AgendaEventForScheduling, 'start_date' | 'end_date' | 'recurring' | 'recurring_end_date'>,
	fromDate: string,
	toDate: string,
): boolean {
	if (event.start_date > toDate) return false;
	if (event.recurring) {
		return event.recurring_end_date == null || event.recurring_end_date >= fromDate;
	}
	const rangeEnd = event.end_date ?? event.start_date;
	return rangeEnd >= fromDate;
}

function toExistingAgendaEventForSlot(event: AgendaEventForScheduling): ExistingAgendaEventForSlot {
	return {
		start_date: event.start_date,
		end_date: event.end_date,
		start_time: event.start_time,
		end_time: event.end_time,
		is_all_day: event.is_all_day,
		recurring: event.recurring,
		recurring_frequency: (event.recurring_frequency as LessonFrequency | null) ?? null,
		recurring_end_date: event.recurring_end_date,
	};
}

/** Manual/project agenda blocks keyed by teacher participant. */
export function groupAgendaEventsByTeacher(
	participants: AgendaParticipantForScheduling[],
	events: AgendaEventForScheduling[],
): Map<string, ExistingAgendaEventForSlot[]> {
	const eventsById = new Map(events.map((event) => [event.id, event]));
	const agendaEventsByTeacher = new Map<string, ExistingAgendaEventForSlot[]>();

	for (const participant of participants) {
		const event = eventsById.get(participant.event_id);
		if (!event || !SCHEDULING_AGENDA_SOURCE_TYPES.has(event.source_type)) continue;
		const arr = agendaEventsByTeacher.get(participant.user_id) ?? [];
		arr.push(toExistingAgendaEventForSlot(event));
		agendaEventsByTeacher.set(participant.user_id, arr);
	}

	return agendaEventsByTeacher;
}
