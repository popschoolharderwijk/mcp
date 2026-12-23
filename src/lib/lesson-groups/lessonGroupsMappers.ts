import type { ClassStatus, ScheduledClassRow } from '@/types/lesson-agreements';

export interface ClassParticipantInfo {
	user_id: string;
	first_name: string | null;
	last_name: string | null;
	email: string | null;
}

export interface ScheduledClassTableRow extends ScheduledClassRow {
	lesson_type_name: string;
	lesson_form_name: string;
	teacher_first_name: string | null;
	teacher_last_name: string | null;
	teacher_email: string | null;
	teacher_avatar_url: string | null;
	members: ClassParticipantInfo[];
	display_name: string;
}

type ProfileRow = {
	user_id: string;
	first_name: string | null;
	last_name: string | null;
	email: string | null;
	avatar_url?: string | null;
};

export const OCCUPYING_CLASS_STATUSES: ClassStatus[] = ['forming', 'active', 'underfilled'];

export function formatClassDisplayName(params: { lessonFormName: string; dayName: string; startTime: string }): string {
	return `${params.lessonFormName} · ${params.dayName} ${params.startTime}`;
}

export function buildMemberMap(
	agreementRows: Array<{ scheduled_class_id: string; student_user_id: string }>,
	studentMap: Map<string, ProfileRow>,
): Map<string, ClassParticipantInfo[]> {
	const classMembers = new Map<string, ClassParticipantInfo[]>();
	for (const agreement of agreementRows) {
		const members = classMembers.get(agreement.scheduled_class_id) ?? [];
		const studentProfile = studentMap.get(agreement.student_user_id);
		members.push({
			user_id: agreement.student_user_id,
			first_name: studentProfile?.first_name ?? null,
			last_name: studentProfile?.last_name ?? null,
			email: studentProfile?.email ?? null,
		});
		classMembers.set(agreement.scheduled_class_id, members);
	}
	return classMembers;
}

export function mapScheduledClassTableRow(
	scheduledClass: ScheduledClassRow,
	lessonTypeMap: Map<string, { name: string }>,
	offeringMap: Map<string, { name: string }>,
	profileMap: Map<string, ProfileRow>,
	classMembers: Map<string, ClassParticipantInfo[]>,
	dayName: string,
	formattedStartTime: string,
): ScheduledClassTableRow {
	const lessonType = lessonTypeMap.get(scheduledClass.lesson_type_id);
	const offering = offeringMap.get(scheduledClass.lesson_form_id);
	const teacher = profileMap.get(scheduledClass.teacher_user_id);
	const lessonFormName = offering?.name ?? '—';
	return {
		...scheduledClass,
		lesson_type_name: lessonType?.name ?? '—',
		lesson_form_name: lessonFormName,
		teacher_first_name: teacher?.first_name ?? null,
		teacher_last_name: teacher?.last_name ?? null,
		teacher_email: teacher?.email ?? null,
		teacher_avatar_url: teacher?.avatar_url ?? null,
		members: classMembers.get(scheduledClass.id) ?? [],
		display_name: formatClassDisplayName({
			lessonFormName,
			dayName,
			startTime: formattedStartTime,
		}),
	};
}
