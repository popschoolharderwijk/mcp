import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { getSlotStatuses, type SlotWithStatus } from '@/lib/agreementSlots';
import { loadWizardTeachers } from '@/lib/agreements/loadWizardTeachers';
import type { RawAgreementRow } from '@/lib/agreements/mapAgreementTableRow';
import {
	fetchAgreementProfiles,
	getTeacherUserIdFromJoin,
	mapLoadedAgreementRow,
} from '@/lib/agreements/wizardLoadHelpers';
import { saveWizardAgreement, type WizardSaveForm } from '@/lib/agreements/wizardSaveHelpers';
import { formatDateToDb, now } from '@/lib/date/date-format';
import { agreementRoomNameFromJoin, resolveAgreementRoomName } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import {
	type AgreementAgendaFocusSeries,
	buildAgreementLessonAgendaFocus,
	pickAgendaSeriesByStartTime,
} from '@/lib/lessons/lessonScheduleSummaryHelpers';
import type { AgreementTableRow, LessonFrequency, WizardTeacherInfo } from '@/types/lesson-agreements';

type AgreementLoadParams = {
	id: string;
	navigate: NavigateFunction;
};

export type AgreementAgendaFocus = {
	focusDate: string;
	focusStartTime: string;
	focusEventId: string | null;
};

export type AgreementLoadResult = {
	agreement: AgreementTableRow;
	loadedPeriod: { start_date: string; end_date: string | null };
	roomName: string | null;
	agendaFocus: AgreementAgendaFocus | null;
};

type TeacherSlotsLoadParams = {
	teacherUserId: string;
	startDate: string;
	endDate: string;
	initialAgreement: AgreementTableRow | null;
	selectedLessonType: { duration_minutes: number; frequency: LessonFrequency };
};

type TeachersLoadParams = {
	lessonTypeId: string;
};

type SaveParams = {
	form: WizardSaveForm;
	isDuoLesson: boolean;
	fromRequestId: string | null;
	returnTo: string | null;
	navigate: NavigateFunction;
};

type WizardLoadPhase = 'agreement' | 'teacherSlots' | 'teachers' | 'save';

type LinkedAgendaLookup = {
	agreementId: string;
	lessonGroupId: string | null;
	teacherUserId: string | undefined;
	studentUserId: string;
	startTime: string;
};

async function loadStudentTeacherRecurringAgendaEvent(
	teacherUserId: string,
	studentUserId: string,
	startTime: string,
): Promise<AgreementAgendaFocusSeries | null> {
	const { data: participation } = await supabase
		.from('agenda_participants')
		.select('event_id')
		.eq('user_id', studentUserId);
	const eventIds = [...new Set((participation ?? []).map((row) => row.event_id))];
	if (eventIds.length === 0) return null;

	const { data: events } = await supabase
		.from('agenda_events')
		.select('id, start_date, start_time, recurring_frequency, recurring_end_date')
		.eq('owner_user_id', teacherUserId)
		.eq('recurring', true)
		.in('id', eventIds);

	return pickAgendaSeriesByStartTime(events ?? [], startTime);
}

async function loadGroupScheduleAsAgendaSeries(lessonGroupId: string): Promise<AgreementAgendaFocusSeries | null> {
	const { data: group } = await supabase
		.from('lesson_groups')
		.select('start_date, start_time, frequency, end_date')
		.eq('id', lessonGroupId)
		.maybeSingle();
	if (!group) return null;
	return {
		id: '',
		start_date: group.start_date,
		start_time: group.start_time,
		recurring_frequency: group.frequency,
		recurring_end_date: group.end_date,
	};
}

async function loadParticipantOrGroupAgendaSeries(
	params: LinkedAgendaLookup,
	lessonGroupId: string,
): Promise<AgreementAgendaFocusSeries | null> {
	if (params.teacherUserId) {
		const participantEvent = await loadStudentTeacherRecurringAgendaEvent(
			params.teacherUserId,
			params.studentUserId,
			params.startTime,
		);
		if (participantEvent) return participantEvent;
	}
	return loadGroupScheduleAsAgendaSeries(lessonGroupId);
}

async function loadSourceAgendaEvent(
	sourceType: 'lesson_group' | 'lesson_agreement',
	sourceId: string,
): Promise<AgreementAgendaFocusSeries | null> {
	const { data } = await supabase
		.from('agenda_events')
		.select('id, start_date, start_time, recurring_frequency, recurring_end_date')
		.eq('source_type', sourceType)
		.eq('source_id', sourceId)
		.maybeSingle();
	return data;
}

async function loadFallbackParticipantAgendaEvent(
	params: LinkedAgendaLookup,
): Promise<AgreementAgendaFocusSeries | null> {
	if (!params.teacherUserId) return null;
	return loadStudentTeacherRecurringAgendaEvent(params.teacherUserId, params.studentUserId, params.startTime);
}

async function loadAgreementLinkedAgendaEvent(params: LinkedAgendaLookup): Promise<AgreementAgendaFocusSeries | null> {
	if (params.lessonGroupId) {
		const groupEvent = await loadSourceAgendaEvent('lesson_group', params.lessonGroupId);
		return groupEvent ?? loadParticipantOrGroupAgendaSeries(params, params.lessonGroupId);
	}

	const agreementEvent = await loadSourceAgendaEvent('lesson_agreement', params.agreementId);
	return agreementEvent ?? loadFallbackParticipantAgendaEvent(params);
}

/** Loads agreement detail without route navigation (dialog peek / page share this). */
export async function loadAgreementDetail(id: string): Promise<AgreementLoadResult | null> {
	const { data, error } = await supabase
		.from('lesson_agreements')
		.select(
			`id, created_at, day_of_week, start_time, start_date, end_date, is_active, notes, duo_pair_id,
			lesson_group_id, student_user_id, teacher_user_id, lesson_type_id, duration_minutes, frequency, price_per_lesson,
			stripe_schedule_id, commitment_end, cancellation_requested_at, cancellation_effective_date,
			lesson_types(id, name, icon, color), 
			teachers(user_id)`,
		)
		.eq('id', id)
		.single();

	if (error || !data) {
		toast.error('Overeenkomst niet gevonden');
		return null;
	}

	const teacherUserId = getTeacherUserIdFromJoin(data.teachers);
	const profileMap = await fetchAgreementProfiles(teacherUserId, data.student_user_id);
	const [roomName, agendaEvent] = await Promise.all([
		loadAgreementRoomName(teacherUserId, data.day_of_week, data.start_time),
		loadAgreementLinkedAgendaEvent({
			agreementId: data.id,
			lessonGroupId: data.lesson_group_id,
			teacherUserId,
			studentUserId: data.student_user_id,
			startTime: data.start_time,
		}),
	]);

	return {
		loadedPeriod: { start_date: data.start_date, end_date: data.end_date ?? null },
		agreement: mapLoadedAgreementRow(data as RawAgreementRow, profileMap),
		roomName,
		agendaFocus: buildAgreementLessonAgendaFocus({
			dayOfWeek: data.day_of_week,
			frequency: data.frequency,
			startDate: data.start_date,
			endDate: data.end_date,
			startTime: data.start_time,
			fromDate: formatDateToDb(now()),
			agendaEvent,
		}),
	};
}

async function loadAgreement(params: AgreementLoadParams): Promise<AgreementLoadResult | null> {
	const result = await loadAgreementDetail(params.id);
	if (!result) {
		params.navigate('/agreements');
		return null;
	}
	return result;
}

async function loadAgreementRoomName(
	teacherUserId: string | undefined,
	dayOfWeek: number,
	startTime: string,
): Promise<string | null> {
	if (!teacherUserId) return null;

	const { data } = await supabase
		.from('teacher_availability')
		.select('start_time, end_time, rooms(name)')
		.eq('teacher_user_id', teacherUserId)
		.eq('day_of_week', dayOfWeek);

	const slots = (data ?? []).map((row) => ({
		start_time: row.start_time,
		end_time: row.end_time,
		room_name: agreementRoomNameFromJoin(row.rooms),
	}));

	return resolveAgreementRoomName(slots, startTime);
}

async function loadTeacherSlots(params: TeacherSlotsLoadParams): Promise<SlotWithStatus[] | null> {
	const [avail, agreements] = await Promise.all([
		supabase
			.from('teacher_availability')
			.select('day_of_week, start_time, end_time, rooms(name)')
			.eq('teacher_user_id', params.teacherUserId),
		supabase
			.from('lesson_agreements')
			.select('id, day_of_week, start_time, start_date, end_date, duration_minutes, frequency')
			.eq('teacher_user_id', params.teacherUserId)
			.lte('start_date', params.endDate),
	]);

	if (avail.error) {
		toast.error('Fout bij laden beschikbaarheid');
		return null;
	}

	const filteredAgreements = (agreements.data ?? [])
		.filter((a) => a.start_date <= params.endDate && (a.end_date === null || a.end_date >= params.startDate))
		.filter((a) => !params.initialAgreement || a.id !== params.initialAgreement.id)
		.map((a) => ({
			day_of_week: a.day_of_week,
			start_time: a.start_time,
			start_date: a.start_date,
			end_date: a.end_date,
			frequency: a.frequency,
			duration_minutes: a.duration_minutes,
		}));

	const availabilitySlots = (avail.data ?? []).map((row) => ({
		day_of_week: row.day_of_week,
		start_time: row.start_time,
		end_time: row.end_time,
		room_name: agreementRoomNameFromJoin(row.rooms),
	}));

	return getSlotStatuses(
		new Date(params.startDate),
		new Date(params.endDate),
		availabilitySlots,
		filteredAgreements,
		params.selectedLessonType.duration_minutes,
		params.selectedLessonType.frequency,
	);
}

type WizardLoadHandler = (
	params: AgreementLoadParams | TeacherSlotsLoadParams | TeachersLoadParams | SaveParams,
) => Promise<AgreementLoadResult | null | SlotWithStatus[] | null | WizardTeacherInfo[] | boolean>;

const wizardLoadHandlers: Record<WizardLoadPhase, WizardLoadHandler> = {
	agreement: (params) => loadAgreement(params as AgreementLoadParams),
	teacherSlots: (params) => loadTeacherSlots(params as TeacherSlotsLoadParams),
	teachers: (params) => loadWizardTeachers((params as TeachersLoadParams).lessonTypeId),
	save: (params) => saveWizardAgreement(params as SaveParams),
};

export async function runWizardLoad(
	phase: 'agreement',
	params: AgreementLoadParams,
): Promise<AgreementLoadResult | null>;
export async function runWizardLoad(
	phase: 'teacherSlots',
	params: TeacherSlotsLoadParams,
): Promise<SlotWithStatus[] | null>;
export async function runWizardLoad(phase: 'teachers', params: TeachersLoadParams): Promise<WizardTeacherInfo[]>;
export async function runWizardLoad(phase: 'save', params: SaveParams): Promise<boolean>;
export async function runWizardLoad(
	phase: WizardLoadPhase,
	params: AgreementLoadParams | TeacherSlotsLoadParams | TeachersLoadParams | SaveParams,
): Promise<AgreementLoadResult | null | SlotWithStatus[] | null | WizardTeacherInfo[] | boolean> {
	return wizardLoadHandlers[phase](params);
}

export {
	shouldLoadTeacherSlots,
	shouldLoadTeachers,
} from '@/lib/agreements/wizardLoadHelpers';
