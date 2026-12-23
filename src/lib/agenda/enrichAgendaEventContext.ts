import type { AgendaEventDeviationRow } from '@/types/agenda-events';
import type { AgendaLessonAgreement } from '@/types/lesson-agreements';
import type { ProjectInfo } from '@/types/projects';
import type { User } from '@/types/users';

export interface ScheduledClassInfo {
	id: string;
	name: string;
	lessonTypeId: string | null;
	lessonTypeName: string | null;
	lessonTypeIcon: string | null;
	lessonTypeColor: string | null;
	lessonFormId?: string | null;
	lessonFormName?: string | null;
	teacherUserId: string;
	memberUserIds: string[];
	/** Combined non-empty notes from active member agreements */
	notes: string | null;
	maxParticipants: number;
}

export interface TrialLessonInfo {
	id: string;
	studentUserId: string;
	teacherUserId: string;
	lessonTypeId: string;
	lessonTypeName: string;
	lessonTypeIcon: string | null;
	lessonTypeColor: string | null;
}

export interface EnrichAgendaEventContext {
	participantCountByEventId: Map<string, number>;
	participantNamesByEventId: Map<string, string[]>;
	participantUserIdsByEventId: Map<string, string[]>;
	participantCountByDeviationId: Map<string, number>;
	participantNamesByDeviationId: Map<string, string[]>;
	projectsMap: Map<string, ProjectInfo>;
	scheduledClassesMap: Map<string, ScheduledClassInfo>;
	trialsMap: Map<string, TrialLessonInfo>;
	agreementsMap: Map<string, AgendaLessonAgreement>;
	deviationsByEventId: Map<string, Map<string, AgendaEventDeviationRow>>;
	profileMap: Map<string, User>;
	viewerUserId: string | undefined;
}
