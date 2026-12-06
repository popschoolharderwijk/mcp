import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { indexByUserId } from '@/lib/collections';
import type { User } from '@/types/users';

type TrialLessonRow = Tables<'trial_lessons'>;

type TrialLessonDisplayProfile = Pick<
	User,
	'user_id' | 'first_name' | 'last_name' | 'avatar_url' | 'email' | 'phone_number'
>;

type TrialLessonProfileRow = TrialLessonDisplayProfile;

function toDisplayProfile(userId: string, profile: TrialLessonProfileRow | undefined): TrialLessonDisplayProfile {
	if (!profile) {
		return {
			user_id: userId,
			first_name: null,
			last_name: null,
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
};

function collectTrialProfileUserIds(trials: TrialLessonRow[]): string[] {
	const ids = new Set<string>();
	for (const trial of trials) {
		ids.add(trial.teacher_user_id);
		if (trial.created_by) ids.add(trial.created_by);
	}
	return Array.from(ids);
}

function enrichSingleTrialLesson<T extends TrialLessonRow>(
	trial: T,
	profileMap: Map<string, TrialLessonProfileRow>,
	lessonTypeMap: Map<string, string>,
): T & EnrichedTrialLessonStudent {
	return {
		...trial,
		teacher: toDisplayProfile(trial.teacher_user_id, profileMap.get(trial.teacher_user_id)),
		lesson_type_name: lessonTypeMap.get(trial.lesson_type_id) ?? null,
		created_by_profile: trial.created_by
			? toDisplayProfile(trial.created_by, profileMap.get(trial.created_by))
			: null,
	};
}

export async function enrichTrialLessons<T extends TrialLessonRow>(
	trials: T[],
): Promise<(T & EnrichedTrialLessonStudent)[]> {
	const userIds = collectTrialProfileUserIds(trials);
	const lessonTypeIds = Array.from(new Set(trials.map((trial) => trial.lesson_type_id)));

	const [profilesRes, lessonTypesRes] = await Promise.all([
		userIds.length === 0
			? Promise.resolve({ data: [], error: null })
			: supabase
					.from('assigned_teacher_display')
					.select('user_id, first_name, last_name, avatar_url, email, phone_number')
					.in('user_id', userIds),
		lessonTypeIds.length > 0
			? supabase.from('lesson_types').select('id, name').in('id', lessonTypeIds)
			: Promise.resolve({ data: [], error: null }),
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

	return trials.map((trial) => enrichSingleTrialLesson(trial, profileMap, lessonTypeMap));
}
