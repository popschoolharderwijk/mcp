import type { PersonProfileKind } from '@/components/profile/personProfileContext';
import { formatLessonOptionSummary } from '@/lib/frequencies';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import type { LessonFrequency } from '@/types/lesson-agreements';
import type { User } from '@/types/users';

export type SignupApplicantProfileRow = Pick<User, 'user_id' | 'first_name' | 'last_name' | 'email' | 'avatar_url'>;

export type SignupApplicantProfile = SignupApplicantProfileRow & {
	peekKind: PersonProfileKind;
};

/** Signup context prefers student when someone is both student and teacher. */
export function resolveSignupApplicantPeekKind(
	userId: string,
	studentIds: Set<string>,
	teacherIds: Set<string>,
): PersonProfileKind {
	if (studentIds.has(userId)) return 'student';
	if (teacherIds.has(userId)) return 'teacher';
	return 'user';
}

export function collectSignupApplicantUserIds(profiles: SignupApplicantProfileRow[] | null): string[] {
	return [...new Set((profiles ?? []).map((profile) => profile.user_id))];
}

function formatTeacherDisplayName(firstName: string | null, lastName: string | null): string {
	return `${firstName ?? ''} ${lastName ?? ''}`.trim() || 'Docent';
}

export function enrichSignupRequestRow(
	row: SignupRequestRowBase,
	optionMap: Map<string, string>,
	trialMap: Map<string, { date: string; time: string; teacher_user_id: string }>,
	teacherNames: Map<string, string>,
): SignupRequestRowBase {
	const trial = trialMap.get(row.id);
	const optionLabel = row.lesson_type_option_id ? (optionMap.get(row.lesson_type_option_id) ?? null) : null;
	const trialTeacherName = trial ? (teacherNames.get(trial.teacher_user_id) ?? null) : null;
	return {
		...row,
		option_label: optionLabel,
		trial_scheduled_date: trial?.date ?? null,
		trial_scheduled_time: trial?.time ?? null,
		trial_teacher_name: trialTeacherName,
	};
}

export function collectUniqueOptionIds(rows: SignupRequestRowBase[]): string[] {
	return [...new Set(rows.map((r) => r.lesson_type_option_id).filter((v): v is string => Boolean(v)))];
}

export function buildOptionLabelMap(
	options: Array<{
		id: string;
		duration_minutes: number;
		frequency: LessonFrequency;
		price_per_lesson: number;
	}> | null,
): Map<string, string> {
	const optionMap = new Map<string, string>();
	for (const option of options ?? []) {
		optionMap.set(option.id, formatLessonOptionSummary(option));
	}
	return optionMap;
}

export function buildTrialMap(
	trials: Array<{
		signup_request_id: string | null;
		scheduled_date: string;
		scheduled_start_time: string;
		teacher_user_id: string;
	}> | null,
): Map<string, { date: string; time: string; teacher_user_id: string }> {
	const trialMap = new Map<string, { date: string; time: string; teacher_user_id: string }>();
	for (const trial of trials ?? []) {
		if (!trial.signup_request_id) continue;
		trialMap.set(trial.signup_request_id, {
			date: trial.scheduled_date,
			time: trial.scheduled_start_time,
			teacher_user_id: trial.teacher_user_id,
		});
	}
	return trialMap;
}

export function buildTeacherNameMap(
	profiles: Array<{ user_id: string; first_name: string | null; last_name: string | null }> | null,
): Map<string, string> {
	const teacherNames = new Map<string, string>();
	for (const profile of profiles ?? []) {
		teacherNames.set(profile.user_id, formatTeacherDisplayName(profile.first_name, profile.last_name));
	}
	return teacherNames;
}

export function buildSignupApplicantEmailOrFilter(emails: string[]): string | null {
	const unique = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter((email) => email.length > 0))];
	if (unique.length === 0) return null;
	return unique.map((email) => `email.ilike."${email.replace(/"/g, '')}"`).join(',');
}

export function buildSignupApplicantMap(
	profiles: SignupApplicantProfileRow[] | null,
	studentIds: Set<string>,
	teacherIds: Set<string>,
): Map<string, SignupApplicantProfile> {
	const applicants = new Map<string, SignupApplicantProfile>();
	for (const profile of profiles ?? []) {
		const email = profile.email.trim().toLowerCase();
		if (!email || applicants.has(email)) continue;
		applicants.set(email, {
			...profile,
			peekKind: resolveSignupApplicantPeekKind(profile.user_id, studentIds, teacherIds),
		});
	}
	return applicants;
}

export function signupApplicantForEmail(
	email: string,
	applicants: Map<string, SignupApplicantProfile>,
): SignupApplicantProfile | null {
	return applicants.get(email.trim().toLowerCase()) ?? null;
}

export function signupApplicantDisplayProfile(row: {
	first_name: string;
	last_name: string;
	email: string;
	applicant?: SignupApplicantProfile | null;
}): Pick<User, 'first_name' | 'last_name' | 'email' | 'avatar_url'> & { user_id?: string } {
	if (row.applicant) {
		return {
			user_id: row.applicant.user_id,
			first_name: row.applicant.first_name,
			last_name: row.applicant.last_name,
			email: row.applicant.email,
			avatar_url: row.applicant.avatar_url,
		};
	}
	return {
		first_name: row.first_name,
		last_name: row.last_name,
		email: row.email,
		avatar_url: null,
	};
}

export function collectTeacherUserIds(
	trialMap: Map<string, { date: string; time: string; teacher_user_id: string }>,
): string[] {
	return [...new Set([...trialMap.values()].map((v) => v.teacher_user_id))];
}
