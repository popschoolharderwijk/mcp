import type { Tables } from '@/integrations/supabase/types';
import { membershipIdsFromRows } from '@/lib/layout/commandPaletteSearchHelpers';
import {
	buildOptionLabelMap,
	buildSignupApplicantEmailOrFilter,
	buildSignupApplicantMap,
	buildTeacherProfileMap,
	buildTrialMap,
	collectSignupApplicantUserIds,
	collectTeacherUserIds,
	collectUniqueOptionIds,
	enrichSignupRequestRow,
	type SignupApplicantProfile,
	type SignupTrialTeacherProfile,
	signupApplicantForEmail,
} from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';
import {
	groupAvailabilityByTeacher,
	resolveTrialRoomName,
	type TeacherAvailabilityRoomRow,
} from '@/lib/trial-lessons/trialLessonRoomHelpers';

export function buildAgreementWizardUrl(input: {
	requestId: string;
	studentUserId: string;
	lessonTypeId: string;
	lessonTypeOptionId: string | null;
	returnTo?: '/signup-requests' | '/trial-lessons';
}): string {
	const optionParam = input.lessonTypeOptionId ? `&optionId=${input.lessonTypeOptionId}` : '';
	const returnParam = input.returnTo ? `&returnTo=${encodeURIComponent(input.returnTo)}` : '';
	return `/agreements/new?fromRequest=${input.requestId}&studentUserId=${input.studentUserId}&lessonTypeId=${input.lessonTypeId}${optionParam}${returnParam}`;
}

export function shouldSkipAgreementWizard(isGroupLesson: boolean, lessonGroupId: string | null): boolean {
	return isGroupLesson && Boolean(lessonGroupId);
}

export type SignupRequestTrialOverlay = {
	id: string;
	scheduled_date: string;
	scheduled_start_time: string;
	duration_minutes: number;
	teacher_user_id: string;
	agenda_event_id: string | null;
	given_at: string | null;
	cancelled_at: string | null;
	room_name: string;
};

export type SignupRequestTrialFields = {
	trial_id: string | null;
	trial_scheduled_date: string | null;
	trial_scheduled_time: string | null;
	trial_duration_minutes: number | null;
	trial_teacher: SignupTrialTeacherProfile | null;
	trial_agenda_event_id: string | null;
	trial_given_at: string | null;
	trial_cancelled_at: string | null;
	trial_room_name: string | null;
};

const EMPTY_SIGNUP_REQUEST_TRIAL_FIELDS: SignupRequestTrialFields = {
	trial_id: null,
	trial_scheduled_date: null,
	trial_scheduled_time: null,
	trial_duration_minutes: null,
	trial_teacher: null,
	trial_agenda_event_id: null,
	trial_given_at: null,
	trial_cancelled_at: null,
	trial_room_name: null,
};

export type SignupRequestRowBase = Tables<'lesson_signup_requests'> &
	SignupRequestTrialFields & {
		lesson_type_name: string | null;
		lesson_type_icon: string | null;
		lesson_type_color: string | null;
		lesson_group_name: string | null;
		is_group_lesson: boolean;
		option_label: string | null;
		applicant: SignupApplicantProfile | null;
	};

export function mapSignupRequestBaseRow(
	row: Tables<'lesson_signup_requests'> & {
		lesson_types:
			| { id: string; name: string; icon: string | null; color: string | null; is_group_lesson: boolean }
			| { id: string; name: string; icon: string | null; color: string | null; is_group_lesson: boolean }[]
			| null;
		lesson_groups: { id: string; name: string } | { id: string; name: string }[] | null;
	},
): SignupRequestRowBase {
	const lessonType = unwrapRelation(row.lesson_types);
	const lessonGroup = unwrapRelation(row.lesson_groups);
	return {
		...row,
		lesson_type_name: lessonType?.name ?? null,
		lesson_type_icon: lessonType?.icon ?? null,
		lesson_type_color: lessonType?.color ?? null,
		lesson_group_name: lessonGroup?.name ?? null,
		is_group_lesson: lessonType?.is_group_lesson ?? false,
		option_label: null,
		...EMPTY_SIGNUP_REQUEST_TRIAL_FIELDS,
		applicant: null,
	};
}

async function loadSignupTrialOverlayMaps(requestIds: string[]): Promise<{
	trialMap: Map<string, SignupRequestTrialOverlay>;
	teacherProfiles: Map<string, SignupTrialTeacherProfile>;
}> {
	if (requestIds.length === 0) {
		return { trialMap: new Map(), teacherProfiles: new Map() };
	}

	const { supabase } = await import('@/integrations/supabase/client');
	const { data: trials } = await supabase
		.from('trial_lessons')
		.select(
			'id, signup_request_id, scheduled_date, scheduled_start_time, duration_minutes, teacher_user_id, agenda_event_id, given_at, cancelled_at',
		)
		.in('signup_request_id', requestIds)
		.order('scheduled_date', { ascending: false });
	const teacherIdsFromTrials = [...new Set((trials ?? []).map((trial) => trial.teacher_user_id))];
	let availabilityByTeacher = new Map<string, TeacherAvailabilityRoomRow[]>();
	if (teacherIdsFromTrials.length > 0) {
		const { data: availabilityRows } = await supabase
			.from('teacher_availability')
			.select('teacher_user_id, day_of_week, start_time, end_time, rooms(name)')
			.in('teacher_user_id', teacherIdsFromTrials);
		availabilityByTeacher = groupAvailabilityByTeacher((availabilityRows ?? []) as TeacherAvailabilityRoomRow[]);
	}
	const trialMap = buildTrialMap(
		(trials ?? []).map((trial) => ({
			...trial,
			room_name: resolveTrialRoomName(trial, availabilityByTeacher),
		})),
	);
	const teacherIds = collectTeacherUserIds(trialMap);
	if (teacherIds.length === 0) {
		return { trialMap, teacherProfiles: new Map() };
	}

	const { data: profs } = await supabase
		.from('profiles')
		.select('user_id, first_name, last_name, email, avatar_url')
		.in('user_id', teacherIds);
	return { trialMap, teacherProfiles: buildTeacherProfileMap(profs) };
}

export async function enrichSignupRequestRows(baseRows: SignupRequestRowBase[]): Promise<SignupRequestRowBase[]> {
	const { supabase } = await import('@/integrations/supabase/client');
	const optionIds = collectUniqueOptionIds(baseRows);
	let optionMap = new Map<string, string>();
	if (optionIds.length > 0) {
		const { data: opts } = await supabase
			.from('lesson_type_options')
			.select('id, duration_minutes, frequency, price_per_lesson')
			.in('id', optionIds);
		optionMap = buildOptionLabelMap(opts);
	}

	const { trialMap, teacherProfiles } = await loadSignupTrialOverlayMaps(baseRows.map((r) => r.id));

	const applicantFilter = buildSignupApplicantEmailOrFilter(baseRows.map((row) => row.email));
	let applicantMap = new Map<string, SignupApplicantProfile>();
	if (applicantFilter) {
		const { data: profiles } = await supabase
			.from('profiles')
			.select('user_id, first_name, last_name, email, avatar_url')
			.or(applicantFilter);
		const applicantUserIds = collectSignupApplicantUserIds(profiles);
		let studentIds = new Set<string>();
		let teacherIds = new Set<string>();
		if (applicantUserIds.length > 0) {
			const [studentsResult, teachersResult] = await Promise.all([
				supabase.from('students').select('user_id').in('user_id', applicantUserIds),
				supabase.from('teachers').select('user_id').in('user_id', applicantUserIds),
			]);
			studentIds = membershipIdsFromRows(studentsResult.data);
			teacherIds = membershipIdsFromRows(teachersResult.data);
		}
		applicantMap = buildSignupApplicantMap(profiles, studentIds, teacherIds);
	}

	return baseRows.map((row) => ({
		...enrichSignupRequestRow(row, optionMap, trialMap, teacherProfiles),
		applicant: signupApplicantForEmail(row.email, applicantMap),
	}));
}
