import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { indexByUserId } from '@/lib/collections';
import type { User } from '@/types/users';

type TrialLessonRow = Tables<'trial_lessons'>;

export type TrialLessonDisplayProfile = Pick<User, 'user_id' | 'first_name' | 'last_name' | 'avatar_url' | 'email'>;

type TrialLessonProfileRow = TrialLessonDisplayProfile;

function toDisplayProfile(userId: string, profile: TrialLessonProfileRow | undefined): TrialLessonDisplayProfile {
	if (!profile) {
		return {
			user_id: userId,
			first_name: null,
			last_name: null,
			avatar_url: null,
			email: '',
		};
	}
	return {
		user_id: profile.user_id,
		first_name: profile.first_name,
		last_name: profile.last_name,
		avatar_url: profile.avatar_url,
		email: profile.email ?? '',
	};
}

export type EnrichedTrialLessonStudent = TrialLessonRow & {
	teacher: TrialLessonDisplayProfile;
	lesson_type_name: string | null;
	created_by_profile: TrialLessonDisplayProfile | null;
};

export type EnrichedTrialLessonStaff = EnrichedTrialLessonStudent & {
	student: TrialLessonDisplayProfile;
};

interface EnrichOptions {
	includeStudent?: boolean;
}

function collectTrialProfileUserIds(trials: TrialLessonRow[], includeStudent: boolean): string[] {
	const ids = new Set<string>();
	for (const trial of trials) {
		ids.add(trial.teacher_user_id);
		if (includeStudent) ids.add(trial.student_user_id);
		if (trial.created_by) ids.add(trial.created_by);
	}
	return Array.from(ids);
}

function enrichSingleTrialLesson<T extends TrialLessonRow>(
	trial: T,
	profileMap: Map<string, TrialLessonProfileRow>,
	lessonTypeMap: Map<string, string>,
	includeStudent: boolean,
): (T & EnrichedTrialLessonStaff) | (T & EnrichedTrialLessonStudent) {
	const base = {
		...trial,
		teacher: toDisplayProfile(trial.teacher_user_id, profileMap.get(trial.teacher_user_id)),
		lesson_type_name: lessonTypeMap.get(trial.lesson_type_id) ?? null,
		created_by_profile: trial.created_by
			? toDisplayProfile(trial.created_by, profileMap.get(trial.created_by))
			: null,
	};

	if (!includeStudent) {
		return base;
	}

	return {
		...base,
		student: toDisplayProfile(trial.student_user_id, profileMap.get(trial.student_user_id)),
	};
}

export async function enrichTrialLessons<T extends TrialLessonRow>(
	trials: T[],
	options: EnrichOptions = {},
): Promise<(T & EnrichedTrialLessonStaff)[] | (T & EnrichedTrialLessonStudent)[]> {
	const includeStudent = options.includeStudent ?? false;
	const userIds = collectTrialProfileUserIds(trials, includeStudent);
	const lessonTypeIds = Array.from(new Set(trials.map((trial) => trial.lesson_type_id)));

	const profilesQuery =
		userIds.length === 0
			? Promise.resolve({ data: [], error: null })
			: includeStudent
				? supabase
						.from('profiles')
						.select('user_id, first_name, last_name, email, avatar_url')
						.in('user_id', userIds)
				: supabase
						.from('assigned_teacher_display')
						.select('user_id, first_name, last_name, avatar_url')
						.in('user_id', userIds);

	const [profilesRes, lessonTypesRes] = await Promise.all([
		profilesQuery,
		lessonTypeIds.length > 0
			? supabase.from('lesson_types').select('id, name').in('id', lessonTypeIds)
			: Promise.resolve({ data: [], error: null }),
	]);

	const profileMap = indexByUserId(
		(
			(profilesRes.data ?? []) as Array<{
				user_id: string;
				first_name: string | null;
				last_name: string | null;
				avatar_url: string | null;
				email?: string | null;
			}>
		).map((row) => ({
			user_id: row.user_id,
			first_name: row.first_name,
			last_name: row.last_name,
			avatar_url: row.avatar_url,
			// Student path uses assigned_teacher_display (no email); staff keeps profiles.email.
			email: includeStudent ? (row.email ?? '') : '',
		})),
	);
	const lessonTypeMap = new Map((lessonTypesRes.data ?? []).map((lt) => [lt.id, lt.name] as const));

	const enriched: ((T & EnrichedTrialLessonStaff) | (T & EnrichedTrialLessonStudent))[] = [];
	for (const trial of trials) {
		enriched.push(enrichSingleTrialLesson(trial, profileMap, lessonTypeMap, includeStudent));
	}
	return enriched;
}
