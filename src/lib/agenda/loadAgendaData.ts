import type { PostgrestError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { ScheduledClassInfo, TrialLessonInfo } from '@/lib/agenda/enrichAgendaEventContext';
import type { NoLessonPeriod } from '@/lib/agenda/noLessonPeriod';
import { flattenAgreementClassJoin } from '@/lib/agreements/flattenAgreementClassJoin';
import { pushToMapArray } from '@/lib/collections';
import { formatDateToDb, now } from '@/lib/date/date-format';
import { getDisplayName } from '@/lib/display-name';
import { indexAssignedTeacherDisplayRows } from '@/lib/profiles/fetchTeacherProfilesByUserIds';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';
import type { AgendaEventDeviationRow, AgendaEventRow } from '@/types/agenda-events';
import type {
	AgendaLessonAgreement,
	LessonAgreementQuery,
	LessonFrequency,
	LessonTypeDisplayFields,
} from '@/types/lesson-agreements';
import type { ProjectInfo } from '@/types/projects';
import type { User } from '@/types/users';

const PROFILE_SELECT = 'user_id, first_name, last_name, email, avatar_url, phone_number';

const SCHEDULED_CLASS_SELECT =
	'id, lesson_type_id, lesson_form_id, teacher_user_id, day_of_week, start_time, duration_minutes, frequency, max_participants, lesson_types(id, name, icon, color), lesson_forms(id, name)';

const CLASS_AGREEMENT_SELECT =
	'id, student_user_id, lesson_type_id, scheduled_class_id, lesson_form_option_id, price_youth_cents, price_adult_cents, start_date, end_date, is_active, notes, scheduled_classes(id, teacher_user_id, day_of_week, start_time, duration_minutes, frequency, max_participants, class_status, lesson_form_id), lesson_types(id, name, icon, color)';

const TRIAL_LESSON_SELECT = 'id, student_user_id, teacher_user_id, lesson_type_id, lesson_types(id, name, icon, color)';

type AgendaParticipantRow = { event_id: string; user_id: string };

type LessonTypeQueryRow = { id: string; name: string; icon: string | null; color: string | null };

type ScheduledClassQueryRow = {
	id: string;
	lesson_type_id: string;
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	max_participants: number;
	lesson_form_id: string;
	lesson_types: LessonTypeQueryRow | LessonTypeQueryRow[] | null;
	lesson_forms: { id: string; name: string } | { id: string; name: string }[] | null;
};

type TrialLessonQueryRow = {
	id: string;
	student_user_id: string;
	teacher_user_id: string;
	lesson_type_id: string;
	lesson_types: LessonTypeQueryRow | LessonTypeQueryRow[] | null;
};

interface AgendaCoreData {
	events: AgendaEventRow[];
	deviations: AgendaEventDeviationRow[];
	participants: AgendaParticipantRow[];
}

interface EventParticipantMaps {
	countByEventId: Map<string, number>;
	userIdsByEventId: Map<string, string[]>;
}

interface DeviationParticipantMaps {
	countByDeviationId: Map<string, number>;
	namesByDeviationId: Map<string, string[]>;
}

interface AgendaEventSourceIds {
	scheduledClassIds: string[];
	projectIds: string[];
	trialLessonIds: string[];
}

interface AgendaRelatedData {
	agreements: LessonAgreementQuery[];
	agreementsError: PostgrestError | null;
	projectsMap: Map<string, ProjectInfo>;
	scheduledClassesMap: Map<string, ScheduledClassInfo>;
	trialsMap: Map<string, TrialLessonInfo>;
}

type UserParticipantEventIdsResult = { status: 'ok'; eventIds: string[] } | { status: 'empty' } | { status: 'error' };

type AgendaCoreDataResult =
	{ status: 'ok'; data: AgendaCoreData } | { status: 'events_error' } | { status: 'deviations_error' };

function extractSourceIds(events: AgendaEventRow[], sourceType: AgendaEventRow['source_type']): string[] {
	return [
		...new Set(
			events
				.filter(
					(e): e is AgendaEventRow & { source_id: string } =>
						e.source_type === sourceType && e.source_id != null,
				)
				.map((e) => e.source_id),
		),
	];
}

export async function fetchNoLessonPeriods(): Promise<NoLessonPeriod[]> {
	const { data } = await supabase.from('no_lesson_periods').select('start_date, end_date, name');
	return data ?? [];
}

export async function fetchUserParticipantEventIds(userId: string): Promise<UserParticipantEventIdsResult> {
	const { data: participantRows, error } = await supabase
		.from('agenda_participants')
		.select('event_id')
		.eq('user_id', userId);

	if (error) return { status: 'error' };
	if (!participantRows?.length) return { status: 'empty' };

	return { status: 'ok', eventIds: [...new Set(participantRows.map((p) => p.event_id))] };
}

export async function fetchAgendaCoreData(eventIds: string[]): Promise<AgendaCoreDataResult> {
	const [eventsResult, deviationsResult, participantsResult] = await Promise.all([
		supabase.from('agenda_events').select('*').in('id', eventIds),
		supabase.from('agenda_event_deviations').select('*').in('event_id', eventIds),
		supabase.from('agenda_participants').select('event_id, user_id').in('event_id', eventIds),
	]);

	if (eventsResult.error) return { status: 'events_error' };
	if (deviationsResult.error) return { status: 'deviations_error' };

	return {
		status: 'ok',
		data: {
			events: eventsResult.data ?? [],
			deviations: deviationsResult.data ?? [],
			participants: participantsResult.data ?? [],
		},
	};
}

export function buildEventParticipantMaps(participants: AgendaParticipantRow[]): EventParticipantMaps {
	const countByEventId = new Map<string, number>();
	const userIdsByEventId = new Map<string, string[]>();

	for (const participant of participants) {
		countByEventId.set(participant.event_id, (countByEventId.get(participant.event_id) ?? 0) + 1);
		pushToMapArray(userIdsByEventId, participant.event_id, participant.user_id);
	}

	return { countByEventId, userIdsByEventId };
}

export function extractAgendaEventSourceIds(events: AgendaEventRow[]): AgendaEventSourceIds {
	return {
		scheduledClassIds: extractSourceIds(events, 'scheduled_class'),
		projectIds: extractSourceIds(events, 'project'),
		trialLessonIds: extractSourceIds(events, 'trial_lesson'),
	};
}

async function fetchClassAgreements(classIds: string[]): Promise<{
	data: LessonAgreementQuery[];
	error: PostgrestError | null;
}> {
	if (classIds.length === 0) return { data: [], error: null };

	const { data, error } = await supabase
		.from('lesson_agreements')
		.select(CLASS_AGREEMENT_SELECT)
		.in('scheduled_class_id', classIds)
		.eq('is_active', true);

	const rows = (data ?? []).map((row) => flattenAgreementClassJoin(row)) as unknown as LessonAgreementQuery[];
	return { data: rows, error };
}

async function fetchProjects(ids: string[]): Promise<ProjectInfo[]> {
	if (ids.length === 0) return [];

	const { data } = await supabase.from('projects').select('id, name').in('id', ids);
	return data ?? [];
}

async function fetchScheduledClasses(ids: string[]): Promise<ScheduledClassQueryRow[]> {
	if (ids.length === 0) return [];

	const { data } = await supabase.from('scheduled_classes').select(SCHEDULED_CLASS_SELECT).in('id', ids);
	return (data ?? []) as ScheduledClassQueryRow[];
}

async function fetchTrialLessons(ids: string[]): Promise<TrialLessonQueryRow[]> {
	if (ids.length === 0) return [];

	const { data } = await supabase.from('trial_lessons').select(TRIAL_LESSON_SELECT).in('id', ids);
	return (data ?? []) as TrialLessonQueryRow[];
}

async function fetchClassNotesByClassId(classIds: string[]): Promise<Map<string, string>> {
	if (classIds.length === 0) return new Map();

	const { data } = await supabase
		.from('lesson_agreements')
		.select('scheduled_class_id, notes')
		.in('scheduled_class_id', classIds)
		.eq('is_active', true);

	const notesByClassId = new Map<string, string[]>();
	for (const row of data ?? []) {
		const classId = row.scheduled_class_id;
		const notes = row.notes?.trim();
		if (!classId || !notes) continue;
		const existing = notesByClassId.get(classId);
		if (existing) existing.push(notes);
		else notesByClassId.set(classId, [notes]);
	}

	return new Map([...notesByClassId.entries()].map(([classId, parts]) => [classId, parts.join('\n\n')] as const));
}

function lessonTypeFromJoinRow(lessonTypes: LessonTypeQueryRow | LessonTypeQueryRow[] | null) {
	return unwrapRelation(lessonTypes);
}

function lessonTypeDisplayFields(
	lessonType: LessonTypeQueryRow | null | undefined,
	fallbackId: string,
): {
	displayName: string;
	lessonTypeId: string;
	lessonTypeName: string | null;
	lessonTypeIcon: string | null;
	lessonTypeColor: string | null;
} {
	if (!lessonType) {
		return {
			displayName: 'Les',
			lessonTypeId: fallbackId,
			lessonTypeName: null,
			lessonTypeIcon: null,
			lessonTypeColor: null,
		};
	}
	return {
		displayName: lessonType.name,
		lessonTypeId: lessonType.id,
		lessonTypeName: lessonType.name,
		lessonTypeIcon: lessonType.icon,
		lessonTypeColor: lessonType.color,
	};
}

function offeringDisplayFields(
	offering: { id: string; name: string } | null,
	fallbackId: string,
): { lessonFormId: string; lessonFormName: string | null } {
	if (!offering) return { lessonFormId: fallbackId, lessonFormName: null };
	return { lessonFormId: offering.id, lessonFormName: offering.name };
}

function scheduledClassInfoFromRow(
	cls: ScheduledClassQueryRow,
	memberIdsByClassId: Map<string, string[]>,
	notesByClassId: Map<string, string>,
): ScheduledClassInfo {
	const lessonType = lessonTypeDisplayFields(lessonTypeFromJoinRow(cls.lesson_types), cls.lesson_type_id);
	const offering = offeringDisplayFields(unwrapRelation(cls.lesson_forms), cls.lesson_form_id);
	const memberUserIds = memberIdsByClassId.get(cls.id);
	const notes = notesByClassId.get(cls.id);
	return {
		id: cls.id,
		name: lessonType.displayName,
		lessonTypeId: lessonType.lessonTypeId,
		lessonTypeName: lessonType.lessonTypeName,
		lessonTypeIcon: lessonType.lessonTypeIcon,
		lessonTypeColor: lessonType.lessonTypeColor,
		lessonFormId: offering.lessonFormId,
		lessonFormName: offering.lessonFormName,
		teacherUserId: cls.teacher_user_id,
		memberUserIds: memberUserIds ?? [],
		notes: notes ?? null,
		maxParticipants: cls.max_participants,
	};
}

function buildScheduledClassesMap(
	rows: ScheduledClassQueryRow[],
	memberIdsByClassId: Map<string, string[]>,
	notesByClassId: Map<string, string> = new Map(),
): Map<string, ScheduledClassInfo> {
	const scheduledClassesMap = new Map<string, ScheduledClassInfo>();

	for (const cls of rows) {
		scheduledClassesMap.set(cls.id, scheduledClassInfoFromRow(cls, memberIdsByClassId, notesByClassId));
	}

	return scheduledClassesMap;
}

function trialLessonInfoFromRow(trial: TrialLessonQueryRow): TrialLessonInfo {
	const lessonType = lessonTypeFromJoinRow(trial.lesson_types);
	return {
		id: trial.id,
		studentUserId: trial.student_user_id,
		teacherUserId: trial.teacher_user_id,
		lessonTypeId: lessonType?.id ?? trial.lesson_type_id,
		lessonTypeName: lessonType?.name ?? 'Onbekend',
		lessonTypeIcon: lessonType?.icon ?? null,
		lessonTypeColor: lessonType?.color ?? null,
	};
}

function buildTrialsMap(rows: TrialLessonQueryRow[]): Map<string, TrialLessonInfo> {
	return new Map(rows.map((trial) => [trial.id, trialLessonInfoFromRow(trial)]));
}

export async function fetchAgendaRelatedData(sourceIds: AgendaEventSourceIds): Promise<AgendaRelatedData> {
	const [agreementsResult, projects, classRows, notesByClassId, trialRows] = await Promise.all([
		fetchClassAgreements(sourceIds.scheduledClassIds),
		fetchProjects(sourceIds.projectIds),
		fetchScheduledClasses(sourceIds.scheduledClassIds),
		fetchClassNotesByClassId(sourceIds.scheduledClassIds),
		fetchTrialLessons(sourceIds.trialLessonIds),
	]);

	const memberIdsByClassId = new Map<string, string[]>();
	for (const agreement of agreementsResult.data) {
		pushToMapArray(memberIdsByClassId, agreement.scheduled_class_id, agreement.student_user_id);
	}

	return {
		agreements: agreementsResult.data,
		agreementsError: agreementsResult.error,
		projectsMap: new Map(projects.map((project) => [project.id, project])),
		scheduledClassesMap: buildScheduledClassesMap(classRows, memberIdsByClassId, notesByClassId),
		trialsMap: buildTrialsMap(trialRows),
	};
}

function collectAgreementProfileIds(
	agreements: LessonAgreementQuery[],
	agreementsError: PostgrestError | null,
): {
	studentUserIds: string[];
	teacherUserIds: string[];
} {
	if (agreementsError || agreements.length === 0) {
		return { studentUserIds: [], teacherUserIds: [] };
	}

	const studentUserIds = [...new Set(agreements.map((agreement) => agreement.student_user_id))];
	const teacherUserIds = [...new Set(agreements.map((agreement) => agreement.teacher_user_id))];

	return { studentUserIds, teacherUserIds };
}

export function collectAgendaProfileUserIds(params: {
	participants: AgendaParticipantRow[];
	deviations: AgendaEventDeviationRow[];
	agreements: LessonAgreementQuery[];
	agreementsError: PostgrestError | null;
	scheduledClassesMap: Map<string, ScheduledClassInfo>;
	trialsMap: Map<string, TrialLessonInfo>;
}): string[] {
	const deviationUserIds = [...new Set(params.deviations.flatMap((deviation) => deviation.participant_ids ?? []))];
	const { studentUserIds, teacherUserIds } = collectAgreementProfileIds(params.agreements, params.agreementsError);
	const classMemberIds = [...new Set([...params.scheduledClassesMap.values()].flatMap((cls) => cls.memberUserIds))];
	const classTeacherIds = [...new Set([...params.scheduledClassesMap.values()].map((cls) => cls.teacherUserId))];
	const trialUserIds = [
		...new Set([...params.trialsMap.values()].flatMap((trial) => [trial.studentUserId, trial.teacherUserId])),
	];

	return [
		...new Set([
			...params.participants.map((participant) => participant.user_id),
			...deviationUserIds,
			...studentUserIds,
			...teacherUserIds,
			...classMemberIds,
			...classTeacherIds,
			...trialUserIds,
		]),
	];
}

export async function fetchAgendaProfiles(userIds: string[]): Promise<Map<string, User>> {
	if (userIds.length === 0) return new Map();

	const [profilesRes, teacherDisplayRes] = await Promise.all([
		supabase.from('profiles').select(PROFILE_SELECT).in('user_id', userIds),
		supabase
			.from('assigned_teacher_display')
			.select('user_id, first_name, last_name, avatar_url, email, phone_number')
			.in('user_id', userIds),
	]);

	const profileMap = new Map<string, User>(indexAssignedTeacherDisplayRows(teacherDisplayRes.data ?? []));
	for (const profile of profilesRes.data ?? []) {
		profileMap.set(profile.user_id, profile);
	}
	return profileMap;
}

function classmateProfileFromRoster(studentUserId: string, displayName: string): User {
	return {
		user_id: studentUserId,
		first_name: displayName,
		last_name: '',
		email: '',
		avatar_url: null,
		phone_number: null,
	};
}

/** Students cannot read peer profiles; fill classmate display names from the roster RPC. */
export async function fillStudentClassRosterNames(params: {
	viewerUserId: string;
	agreements: LessonAgreementQuery[];
	scheduledClassesMap: Map<string, ScheduledClassInfo>;
	profileMap: Map<string, User>;
}): Promise<void> {
	const onDate = formatDateToDb(now());
	const classIds = [
		...new Set(
			params.agreements
				.filter((agreement) => agreement.student_user_id === params.viewerUserId)
				.map((agreement) => agreement.scheduled_class_id),
		),
	];

	await Promise.all(
		classIds.map(async (classId) => {
			const cls = params.scheduledClassesMap.get(classId);
			if (!cls || cls.teacherUserId === params.viewerUserId) return;

			const { data, error } = await supabase.rpc('get_class_roster_display_names', {
				_scheduled_class_id: classId,
				_on_date: onDate,
			});
			if (error || !data) return;

			const memberIds = new Set(cls.memberUserIds);
			memberIds.add(params.viewerUserId);
			for (const row of data) {
				memberIds.add(row.student_user_id);
				if (!params.profileMap.has(row.student_user_id)) {
					params.profileMap.set(
						row.student_user_id,
						classmateProfileFromRoster(row.student_user_id, row.display_name),
					);
				}
			}
			cls.memberUserIds = [...memberIds];
		}),
	);
}

export function buildParticipantNamesByEventId(
	profileMap: Map<string, User>,
	userIdsByEventId: Map<string, string[]>,
): Map<string, string[]> {
	const namesByEventId = new Map<string, string[]>();

	for (const [eventId, userIds] of userIdsByEventId) {
		if (userIds.length <= 1) continue;
		const names = userIds.map((userId) => getDisplayName(profileMap.get(userId))).sort();
		namesByEventId.set(eventId, names);
	}

	return namesByEventId;
}

export function buildDeviationParticipantMaps(
	deviations: AgendaEventDeviationRow[],
	profileMap: Map<string, User>,
): DeviationParticipantMaps {
	const countByDeviationId = new Map<string, number>();
	const namesByDeviationId = new Map<string, string[]>();

	for (const deviation of deviations) {
		const participantIds = deviation.participant_ids;
		if (!participantIds?.length) continue;

		countByDeviationId.set(deviation.id, participantIds.length);
		const names = participantIds.map((userId) => getDisplayName(profileMap.get(userId))).sort();
		namesByDeviationId.set(deviation.id, names);
	}

	return { countByDeviationId, namesByDeviationId };
}

function agreementLessonTypeFields(
	lessonType: LessonTypeDisplayFields | null,
	fallbackId: string,
): { id: string; name: string; icon: string; color: string } {
	if (!lessonType) {
		return { id: fallbackId, name: '', icon: '', color: '' };
	}
	return {
		id: lessonType.id,
		name: lessonType.name,
		icon: lessonType.icon ?? '',
		color: lessonType.color ?? '',
	};
}

function profileOrNull(profileMap: Map<string, User>, userId: string): User | null {
	const profile = profileMap.get(userId);
	if (!profile) return null;
	return profile;
}

function mapAgendaAgreementWithProfiles(
	agreement: LessonAgreementQuery,
	profileMap: Map<string, User>,
): AgendaLessonAgreement {
	return {
		...agreement,
		profiles: profileOrNull(profileMap, agreement.student_user_id),
		lesson_types: agreementLessonTypeFields(unwrapRelation(agreement.lesson_types), agreement.lesson_type_id),
		teacherUserId: agreement.teacher_user_id,
		teacherProfile: profileOrNull(profileMap, agreement.teacher_user_id),
	} satisfies AgendaLessonAgreement;
}

export function buildAgendaAgreementsWithProfiles(
	agreements: LessonAgreementQuery[],
	agreementsError: PostgrestError | null,
	profileMap: Map<string, User>,
): AgendaLessonAgreement[] {
	if (agreementsError || agreements.length === 0) return [];

	const result: AgendaLessonAgreement[] = [];
	for (const agreement of agreements) {
		result.push(mapAgendaAgreementWithProfiles(agreement, profileMap));
	}
	return result;
}
