import type { CalendarEvent } from '@/components/agenda/types';
import { findAgreementsForClass } from '@/lib/agenda/agendaEventLookup';
import {
	buildLessonAgreementTeacherName,
	buildLessonAgreementTitlePartyName,
	type LessonAgreementStudentInfo,
} from '@/lib/agenda/enrichLessonAgreementHelpers';
import { buildParticipantInfo } from '@/lib/agenda/eventUtils';
import { formatDateToDb } from '@/lib/date/date-format';
import { getDisplayName } from '@/lib/display-name';
import type { AgendaLessonAgreement } from '@/types/lesson-agreements';
import type { User } from '@/types/users';
import type { EnrichAgendaEventContext, ScheduledClassInfo } from './enrichAgendaEventContext';

function withParticipants(ev: CalendarEvent, ctx: EnrichAgendaEventContext): CalendarEvent {
	const deviationId = ev.resource.deviationId;
	const hasDeviationParticipants =
		deviationId &&
		(ctx.participantCountByDeviationId.has(deviationId) || ctx.participantNamesByDeviationId.has(deviationId));

	const participantCount =
		hasDeviationParticipants && deviationId
			? ctx.participantCountByDeviationId.get(deviationId)
			: ev.resource.eventId
				? ctx.participantCountByEventId.get(ev.resource.eventId)
				: undefined;
	const participantNames =
		hasDeviationParticipants && deviationId
			? ctx.participantNamesByDeviationId.get(deviationId)
			: ev.resource.eventId
				? ctx.participantNamesByEventId.get(ev.resource.eventId)
				: undefined;

	return {
		...ev,
		resource: { ...ev.resource, participantCount, participantNames },
	};
}

function enrichProjectAgendaEvent(ev: CalendarEvent, ctx: EnrichAgendaEventContext): CalendarEvent | null {
	if (ev.resource.sourceType !== 'project' || !ev.resource.agreementId) return null;
	const project = ctx.projectsMap.get(ev.resource.agreementId);
	if (!project) return null;
	const appointmentTitle = (typeof ev.title === 'string' ? ev.title : '').trim();
	const displayTitle = appointmentTitle ? `${project.name} - ${appointmentTitle}` : project.name;
	return {
		...ev,
		title: displayTitle,
		resource: {
			...ev.resource,
			projectId: project.id,
			projectName: project.name,
			lessonTypeName: project.name,
			studentName: project.name,
		},
	};
}

function resolveScheduledClassOccurrenceTitle(name: string, count: number): string {
	return count > 0 ? `${name} (${count})` : name;
}

function findScheduledClassOccurrenceDeviation(
	ev: CalendarEvent,
	ctx: EnrichAgendaEventContext,
): { cancelled_participant_ids?: string[] | null; participant_ids?: string[] | null } | undefined {
	if (!ev.resource.eventId || !ev.resource.originalDate) return undefined;
	return ctx.deviationsByEventId.get(ev.resource.eventId)?.get(ev.resource.originalDate);
}

function resolveOccurrenceDate(ev: CalendarEvent): string | undefined {
	if (ev.resource.originalDate) return ev.resource.originalDate;
	if (ev.start) return formatDateToDb(ev.start);
	return undefined;
}

function agreementCoversDate(agreement: AgendaLessonAgreement, dateStr: string | undefined): boolean {
	if (!dateStr) return true;
	if (dateStr < agreement.start_date) return false;
	if (agreement.end_date && dateStr > agreement.end_date) return false;
	return true;
}

function classAgreementsForOccurrence(
	classId: string,
	ctx: EnrichAgendaEventContext,
	dateStr: string | undefined,
): AgendaLessonAgreement[] {
	return findAgreementsForClass(ctx.agreementsMap.values(), classId).filter((agreement) =>
		agreementCoversDate(agreement, dateStr),
	);
}

function resolveOccurrenceStudentIds(
	cls: ScheduledClassInfo,
	agreements: AgendaLessonAgreement[],
	teacherUserId: string,
	deviation: { participant_ids?: string[] | null } | undefined,
	viewerUserId: string | undefined,
): string[] {
	if (deviation?.participant_ids?.length) {
		return deviation.participant_ids.filter((userId) => userId !== teacherUserId);
	}
	const seatedIds = [...new Set(agreements.map((agreement) => agreement.student_user_id))];
	if (seatedIds.length === 0) return cls.memberUserIds;
	const viewerIsSeatedStudent =
		Boolean(viewerUserId) && seatedIds.includes(viewerUserId ?? '') && cls.teacherUserId !== viewerUserId;
	if (viewerIsSeatedStudent) {
		return [...new Set([...seatedIds, ...cls.memberUserIds])];
	}
	return seatedIds;
}

function resolveClassMemberUsers(studentUserIds: string[], profileMap: EnrichAgendaEventContext['profileMap']): User[] {
	return studentUserIds.map((uid) => profileMap.get(uid)).filter((user): user is User => !!user);
}

function buildClassStudentInfo(
	studentUserIds: string[],
	users: User[],
	ctx: EnrichAgendaEventContext,
): LessonAgreementStudentInfo {
	const studentUsers = studentUserIds
		.map((uid) => buildParticipantInfo(ctx.profileMap.get(uid) ?? null, uid))
		.filter((user): user is NonNullable<typeof user> => !!user);
	const studentName =
		studentUserIds.length > 1
			? studentUserIds
					.map((uid) => getDisplayName(ctx.profileMap.get(uid) ?? null))
					.sort()
					.join(' & ')
			: getDisplayName(ctx.profileMap.get(studentUserIds[0] ?? '') ?? null);
	const onlyStudentId = studentUserIds[0];
	const user =
		studentUserIds.length === 1 && onlyStudentId
			? buildParticipantInfo(ctx.profileMap.get(onlyStudentId) ?? null, onlyStudentId)
			: undefined;
	return {
		hasMultipleStudents: studentUserIds.length > 1,
		studentName,
		studentUsers: studentUsers.length > 0 ? studentUsers : users,
		user,
	};
}

function resolveScheduledClassTeacher(
	cls: ScheduledClassInfo,
	agreements: AgendaLessonAgreement[],
	ctx: EnrichAgendaEventContext,
): { teacherUserId: string | undefined; teacherName: string } {
	const teacherUserId = cls.teacherUserId || agreements[0]?.teacher_user_id || agreements[0]?.teacherUserId;
	const teacherProfile =
		(teacherUserId ? ctx.profileMap.get(teacherUserId) : undefined) ?? agreements[0]?.teacherProfile ?? null;
	return { teacherUserId, teacherName: buildLessonAgreementTeacherName(teacherProfile) };
}

function scheduledClassDisplayCount(
	users: User[],
	studentUserIds: string[],
	participantCount: number | undefined,
): number {
	return users.length || studentUserIds.length || (participantCount ?? 0);
}

function enrichScheduledClassAgendaEvent(ev: CalendarEvent, ctx: EnrichAgendaEventContext): CalendarEvent | null {
	if (ev.resource.sourceType !== 'scheduled_class' || !ev.resource.agreementId) return null;
	const cls = ctx.scheduledClassesMap.get(ev.resource.agreementId);
	if (!cls) return null;

	const agreements = classAgreementsForOccurrence(cls.id, ctx, resolveOccurrenceDate(ev));
	const { teacherUserId, teacherName } = resolveScheduledClassTeacher(cls, agreements, ctx);
	const deviation = findScheduledClassOccurrenceDeviation(ev, ctx);
	const studentUserIds = resolveOccurrenceStudentIds(
		cls,
		agreements,
		teacherUserId ?? '',
		deviation,
		ctx.viewerUserId,
	);
	const users = resolveClassMemberUsers(studentUserIds, ctx.profileMap);
	const isGroupLesson = cls.maxParticipants > 2;
	const isMultiSeat = cls.maxParticipants >= 2;
	const studentInfo = buildClassStudentInfo(studentUserIds, users, ctx);
	const count = scheduledClassDisplayCount(users, studentUserIds, ev.resource.participantCount);
	const title = isGroupLesson
		? resolveScheduledClassOccurrenceTitle(cls.name, count)
		: buildLessonAgreementTitlePartyName({
				studentInfo,
				teacherName,
				teacherUserId,
				viewerUserId: ctx.viewerUserId,
			});
	const studentName = isGroupLesson
		? users.map((user) => getDisplayName(user)).join(', ') || cls.name
		: studentInfo.studentName;

	return {
		...ev,
		title,
		resource: buildScheduledClassAgendaResource({
			ev,
			cls,
			studentName,
			teacherName,
			teacherUserId,
			viewerUserId: ctx.viewerUserId,
			isGroupLesson,
			isMultiSeat,
			count,
			studentInfo,
			users,
			studentUserIds,
			deviation,
		}),
	};
}

function buildScheduledClassAgendaResource(params: {
	ev: CalendarEvent;
	cls: ScheduledClassInfo;
	studentName: string;
	teacherName: string;
	teacherUserId: string | undefined;
	viewerUserId: string | undefined;
	isGroupLesson: boolean;
	isMultiSeat: boolean;
	count: number;
	studentInfo: LessonAgreementStudentInfo;
	users: User[];
	studentUserIds: string[];
	deviation: { cancelled_participant_ids?: string[] | null } | undefined;
}): CalendarEvent['resource'] {
	const { ev, cls, isMultiSeat, teacherUserId, studentUserIds } = params;
	return {
		...ev.resource,
		scheduledClassId: cls.id,
		scheduledClassName: cls.name,
		studentName: params.studentName,
		teacherName: params.teacherName,
		teacherUserId,
		viewerIsTeacher: params.viewerUserId === teacherUserId,
		lessonTypeId: cls.lessonTypeId,
		lessonFormId: cls.lessonFormId,
		lessonTypeName: classLessonTypeName(cls),
		lessonTypeColor: classLessonTypeColor(ev.resource.color, cls.lessonTypeColor),
		lessonTypeIcon: cls.lessonTypeIcon,
		isGroupLesson: params.isGroupLesson,
		isDuoLesson: cls.maxParticipants === 2,
		maxParticipants: cls.maxParticipants,
		studentCount: multiSeatCount(isMultiSeat, params.count),
		user: multiSeatUser(isMultiSeat, params.studentInfo.user),
		users: multiSeatUsers(isMultiSeat, params.users),
		participants: multiSeatParticipants(isMultiSeat, teacherUserId, studentUserIds),
		isLesson: true,
		cancelledParticipantIds: cancelledParticipantIds(params.deviation),
		notes: cls.notes,
	};
}

function classLessonTypeName(cls: ScheduledClassInfo): string {
	if (cls.lessonTypeName) return cls.lessonTypeName;
	return cls.name;
}

function classLessonTypeColor(eventColor: string | null | undefined, classColor: string | null): string | null {
	if (eventColor) return eventColor;
	return classColor;
}

function multiSeatCount(isMultiSeat: boolean, count: number): number | undefined {
	if (!isMultiSeat) return undefined;
	return count;
}

function multiSeatUser(isMultiSeat: boolean, user: LessonAgreementStudentInfo['user']): User | undefined {
	if (isMultiSeat) return undefined;
	if (!user) return undefined;
	return user;
}

function multiSeatUsers(isMultiSeat: boolean, users: User[]): User[] | undefined {
	if (!isMultiSeat) return undefined;
	return users;
}

function multiSeatParticipants(
	isMultiSeat: boolean,
	teacherUserId: string | undefined,
	studentUserIds: string[],
): string[] | undefined {
	if (!isMultiSeat) return undefined;
	if (!teacherUserId) return [...studentUserIds];
	return [teacherUserId, ...studentUserIds];
}

function cancelledParticipantIds(
	deviation: { cancelled_participant_ids?: string[] | null } | undefined,
): string[] | undefined {
	if (!deviation) return undefined;
	if (!deviation.cancelled_participant_ids) return undefined;
	return deviation.cancelled_participant_ids;
}

function enrichTrialLessonAgendaEvent(ev: CalendarEvent, ctx: EnrichAgendaEventContext): CalendarEvent | null {
	if (ev.resource.sourceType !== 'trial_lesson' || !ev.resource.agreementId) return null;
	const trial = ctx.trialsMap.get(ev.resource.agreementId);
	if (!trial) return null;

	const student = ctx.profileMap.get(trial.studentUserId);
	const studentName = student ? getDisplayName(student) : 'Onbekend';
	const teacher = ctx.profileMap.get(trial.teacherUserId);
	const teacherName = teacher ? getDisplayName(teacher) : undefined;

	return {
		...ev,
		title: studentName,
		resource: {
			...ev.resource,
			studentName,
			teacherName,
			teacherUserId: trial.teacherUserId,
			viewerIsTeacher: ctx.viewerUserId === trial.teacherUserId,
			lessonTypeId: trial.lessonTypeId,
			lessonTypeName: trial.lessonTypeName,
			lessonTypeColor: ev.resource.color ?? trial.lessonTypeColor,
			lessonTypeIcon: trial.lessonTypeIcon,
			user: student,
			isLesson: true,
		},
	};
}

export function enrichAgendaEvent(ev: CalendarEvent, ctx: EnrichAgendaEventContext): CalendarEvent {
	const enriched = withParticipants(ev, ctx);
	return (
		enrichProjectAgendaEvent(enriched, ctx) ??
		enrichScheduledClassAgendaEvent(enriched, ctx) ??
		enrichTrialLessonAgendaEvent(enriched, ctx) ??
		enriched
	);
}

export type { ScheduledClassInfo, TrialLessonInfo } from './enrichAgendaEventContext';
