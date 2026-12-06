import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { indexByUserId } from '@/lib/collections';
import { agreementRoomNameFromJoin, resolveAgreementRoomLabel } from '@/lib/email/sendAgreementCreatedMailsHelpers';
import type { User } from '@/types/users';

type TrialLessonRow = Tables<'trial_lessons'>;

type TrialLessonDisplayProfile = Pick<
	User,
	'user_id' | 'first_name' | 'last_name' | 'avatar_url' | 'email' | 'phone_number'
>;

type TrialLessonProfileRow = TrialLessonDisplayProfile;

type TeacherAvailabilityRoomRow = {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	end_time: string;
	rooms: { name: string } | { name: string }[] | null;
};

function toDisplayProfile(userId: string, profile: TrialLessonProfileRow | undefined): TrialLessonDisplayProfile {
	if (!profile) {
		return {
			user_id: userId,
			first_name: '',
			last_name: '',
			avatar_url: null,
			email: '',
			phone_number: null,
		};
	}
	return {
		user_id: profile.user_id,
		first_name: profile.first_name,
		last_name: profile.last_name,
		avatar_url: profile.avatar_url,
		email: profile.email ?? '',
		phone_number: profile.phone_number ?? null,
	};
}

export type EnrichedTrialLessonStudent = TrialLessonRow & {
	teacher: TrialLessonDisplayProfile;
	lesson_type_name: string | null;
	created_by_profile: TrialLessonDisplayProfile | null;
	room_name: string;
};

function collectTrialProfileUserIds(trials: TrialLessonRow[]): string[] {
	const ids = new Set<string>();
	for (const trial of trials) {
		ids.add(trial.teacher_user_id);
		if (trial.created_by) ids.add(trial.created_by);
	}
	return Array.from(ids);
}

function collectTrialTeacherUserIds(trials: TrialLessonRow[]): string[] {
	return Array.from(new Set(trials.map((trial) => trial.teacher_user_id)));
}

function dayOfWeekFromScheduledDate(scheduledDate: string): number {
	return new Date(`${scheduledDate}T12:00:00`).getDay();
}

function groupAvailabilityByTeacher(rows: TeacherAvailabilityRoomRow[]): Map<string, TeacherAvailabilityRoomRow[]> {
	const map = new Map<string, TeacherAvailabilityRoomRow[]>();
	for (const row of rows) {
		const list = map.get(row.teacher_user_id) ?? [];
		list.push(row);
		map.set(row.teacher_user_id, list);
	}
	return map;
}

function resolveTrialRoomName(
	trial: TrialLessonRow,
	availabilityByTeacher: Map<string, TeacherAvailabilityRoomRow[]>,
): string {
	const dayOfWeek = dayOfWeekFromScheduledDate(trial.scheduled_date);
	const slots = (availabilityByTeacher.get(trial.teacher_user_id) ?? [])
		.filter((row) => row.day_of_week === dayOfWeek)
		.map((row) => ({
			start_time: row.start_time,
			end_time: row.end_time,
			room_name: agreementRoomNameFromJoin(row.rooms),
		}));
	return resolveAgreementRoomLabel(slots, trial.scheduled_start_time);
}

function enrichSingleTrialLesson<T extends TrialLessonRow>(
	trial: T,
	profileMap: Map<string, TrialLessonProfileRow>,
	lessonTypeMap: Map<string, string>,
	availabilityByTeacher: Map<string, TeacherAvailabilityRoomRow[]>,
): T & EnrichedTrialLessonStudent {
	return {
		...trial,
		teacher: toDisplayProfile(trial.teacher_user_id, profileMap.get(trial.teacher_user_id)),
		lesson_type_name: lessonTypeMap.get(trial.lesson_type_id) ?? null,
		created_by_profile: trial.created_by
			? toDisplayProfile(trial.created_by, profileMap.get(trial.created_by))
			: null,
		room_name: resolveTrialRoomName(trial, availabilityByTeacher),
	};
}

export async function enrichTrialLessons<T extends TrialLessonRow>(
	trials: T[],
): Promise<(T & EnrichedTrialLessonStudent)[]> {
	const userIds = collectTrialProfileUserIds(trials);
	const teacherIds = collectTrialTeacherUserIds(trials);
	const lessonTypeIds = Array.from(new Set(trials.map((trial) => trial.lesson_type_id)));

	const [profilesRes, lessonTypesRes, availabilityRes] = await Promise.all([
		userIds.length === 0
			? Promise.resolve({ data: [], error: null })
			: supabase
					.from('assigned_teacher_display')
					.select('user_id, first_name, last_name, avatar_url, email, phone_number')
					.in('user_id', userIds),
		lessonTypeIds.length > 0
			? supabase.from('lesson_types').select('id, name').in('id', lessonTypeIds)
			: Promise.resolve({ data: [], error: null }),
		teacherIds.length === 0
			? Promise.resolve({ data: [] as TeacherAvailabilityRoomRow[], error: null })
			: supabase
					.from('teacher_availability')
					.select('teacher_user_id, day_of_week, start_time, end_time, rooms(name)')
					.in('teacher_user_id', teacherIds),
	]);

	const profileMap = indexByUserId(
		(profilesRes.data ?? []).map((row) => ({
			user_id: row.user_id,
			first_name: row.first_name,
			last_name: row.last_name,
			avatar_url: row.avatar_url,
			email: row.email ?? '',
			phone_number: row.phone_number,
		})),
	);
	const lessonTypeMap = new Map((lessonTypesRes.data ?? []).map((lt) => [lt.id, lt.name] as const));
	const availabilityByTeacher = groupAvailabilityByTeacher(
		(availabilityRes.data ?? []) as TeacherAvailabilityRoomRow[],
	);

	return trials.map((trial) => enrichSingleTrialLesson(trial, profileMap, lessonTypeMap, availabilityByTeacher));
}
