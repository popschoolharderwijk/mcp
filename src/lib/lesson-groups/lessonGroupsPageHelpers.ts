import type { SupabaseClient } from '@supabase/supabase-js';
import { formatDateToDb, now } from '@/lib/date/date-format';
import { DAY_NAMES } from '@/lib/date/day-index';
import {
	buildMemberMap,
	type ClassParticipantInfo,
	mapScheduledClassTableRow,
	type ScheduledClassTableRow,
} from '@/lib/lesson-groups/lessonGroupsMappers';
import { formatTime } from '@/lib/time/time-format';

export type { ScheduledClassTableRow };

export async function fetchScheduledClassTableRows(client: SupabaseClient): Promise<ScheduledClassTableRow[]> {
	const { data: classesData, error } = await client.from('scheduled_classes').select('*').order('start_date');
	if (error) throw error;

	const classes = classesData ?? [];
	if (classes.length === 0) return [];

	const lessonTypeIds = [...new Set(classes.map((scheduledClass) => scheduledClass.lesson_type_id))];
	const lessonFormIds = [...new Set(classes.map((scheduledClass) => scheduledClass.lesson_form_id))];
	const teacherIds = [...new Set(classes.map((scheduledClass) => scheduledClass.teacher_user_id))];
	const classIds = classes.map((scheduledClass) => scheduledClass.id);

	const [lessonTypesRes, offeringsRes, profilesRes, agreementsRes] = await Promise.all([
		client.from('lesson_types').select('id, name').in('id', lessonTypeIds),
		client.from('lesson_forms').select('id, name').in('id', lessonFormIds),
		client
			.from('view_profiles_with_display_name')
			.select('user_id, first_name, last_name, email, avatar_url')
			.in('user_id', teacherIds),
		client
			.from('lesson_agreements')
			.select('scheduled_class_id, student_user_id, end_date')
			.in('scheduled_class_id', classIds),
	]);

	const today = formatDateToDb(now());
	const agreementRows = openAgreementRows(agreementsRes.data, today);
	const studentIds = [...new Set(agreementRows.map((agreement) => agreement.student_user_id))];
	const studentProfiles = await loadStudentDisplayProfiles(client, studentIds);

	const studentMap = new Map(studentProfiles.map((profile) => [profile.user_id, profile]));
	const lessonTypeMap = new Map((lessonTypesRes.data ?? []).map((lessonType) => [lessonType.id, lessonType]));
	const offeringMap = new Map((offeringsRes.data ?? []).map((offering) => [offering.id, offering]));
	const profileMap = new Map((profilesRes.data ?? []).map((profile) => [profile.user_id, profile]));
	const classMembers = buildMemberMap(agreementRows, studentMap);

	return classes.map((scheduledClass) =>
		mapScheduledClassTableRow(
			scheduledClass,
			lessonTypeMap,
			offeringMap,
			profileMap,
			classMembers,
			classDayName(scheduledClass.day_of_week),
			formatTime(scheduledClass.start_time),
		),
	);
}

function openAgreementRows(
	rows: Array<{ scheduled_class_id: string; student_user_id: string; end_date: string | null }> | null,
	today: string,
) {
	const agreements = rows ?? [];
	return agreements.filter((agreement) => agreementIsOpenOn(agreement.end_date, today));
}

function agreementIsOpenOn(endDate: string | null, today: string): boolean {
	if (!endDate) return true;
	return endDate >= today;
}

async function loadStudentDisplayProfiles(
	client: SupabaseClient,
	studentIds: string[],
): Promise<Array<{ user_id: string; first_name: string; last_name: string; email: string | null }>> {
	if (studentIds.length === 0) return [];
	const { data } = await client
		.from('view_profiles_with_display_name')
		.select('user_id, first_name, last_name, email')
		.in('user_id', studentIds);
	return data ?? [];
}

function classDayName(dayOfWeek: number): string {
	const name = DAY_NAMES[dayOfWeek];
	if (!name) return '';
	return name;
}

export function formatClassParticipantLabel(member: ClassParticipantInfo): string {
	return [member.first_name, member.last_name].filter(Boolean).join(' ') || member.email || 'Onbekend';
}

export async function closeScheduledClass(client: SupabaseClient, classId: string): Promise<{ error: Error | null }> {
	const { error } = await client.from('scheduled_classes').update({ class_status: 'closed' }).eq('id', classId);
	return { error: error ? new Error(error.message) : null };
}
