import type { buildParticipantInfo } from '@/lib/agenda/eventUtils';
import { getDisplayName, getFirstName, joinFirstNames } from '@/lib/display-name';
import type { UserOptional } from '@/types/users';

export interface LessonAgreementStudentInfo {
	hasMultipleStudents: boolean;
	studentName: string;
	studentUsers: NonNullable<ReturnType<typeof buildParticipantInfo>>[];
	user: ReturnType<typeof buildParticipantInfo> | undefined;
}

export function buildLessonAgreementTeacherName(teacherProfile: UserOptional | null | undefined): string {
	return teacherProfile ? getDisplayName(teacherProfile) : 'Docent onbekend';
}

/** Party names for the calendar title: omit the viewer (teacher → students; student → teacher [+ other students]). */
export function buildLessonAgreementTitlePartyName(params: {
	studentInfo: LessonAgreementStudentInfo;
	teacherName: string;
	teacherUserId: string | undefined;
	viewerUserId: string | undefined;
}): string {
	const { studentInfo, teacherName, teacherUserId, viewerUserId } = params;

	if (!viewerUserId || viewerUserId === teacherUserId) {
		if (studentInfo.hasMultipleStudents) {
			return joinFirstNames(studentInfo.studentUsers);
		}
		return studentInfo.studentName;
	}

	if (!studentInfo.hasMultipleStudents) {
		return teacherName;
	}

	const otherStudentFirstNames = studentInfo.studentUsers
		.filter((user) => user.user_id !== viewerUserId)
		.map((user) => getFirstName(user))
		.sort((left, right) => left.localeCompare(right, 'nl'));
	return [teacherName, ...otherStudentFirstNames].join(' & ');
}
