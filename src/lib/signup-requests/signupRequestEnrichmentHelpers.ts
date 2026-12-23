import type { PersonProfileKind } from '@/components/profile/personProfileContext';
import { pickAgeTariff, pickPriceCents } from '@/lib/billing/ageTariff';
import { DATE_TIME_UI_SEPARATOR, formatDateToDb, now } from '@/lib/date/date-format';
import { getDayNameFromDbIndex } from '@/lib/date/day-index';
import { formatLessonOptionSummary } from '@/lib/frequencies';
import type {
	SignupRequestRowBase,
	SignupRequestTrialFields,
	SignupRequestTrialOverlay,
} from '@/lib/signup-requests/signupRequestsPageHelpers';
import { formatTime } from '@/lib/time/time-format';
import type { LessonFormPaymentMode, LessonFrequency } from '@/types/lesson-agreements';
import type { User, UserOptional } from '@/types/users';

type SignupApplicantProfileRow = Pick<User, 'user_id' | 'first_name' | 'last_name' | 'email' | 'avatar_url'>;

export type SignupApplicantProfile = SignupApplicantProfileRow & {
	peekKind: PersonProfileKind;
};

export type SignupTrialTeacherProfile = Pick<User, 'user_id' | 'first_name' | 'last_name' | 'email' | 'avatar_url'>;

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

const EMPTY_SIGNUP_TRIAL_OVERLAY_FIELDS: SignupRequestTrialFields = {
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

function resolveSignupTrialOverlayFields(
	signupRequestId: string,
	trialMap: Map<string, SignupRequestTrialOverlay>,
	teacherProfiles: Map<string, SignupTrialTeacherProfile>,
): SignupRequestTrialFields {
	const trial = trialMap.get(signupRequestId);
	if (!trial) return EMPTY_SIGNUP_TRIAL_OVERLAY_FIELDS;
	return {
		trial_id: trial.id,
		trial_scheduled_date: trial.scheduled_date,
		trial_scheduled_time: trial.scheduled_start_time,
		trial_duration_minutes: trial.duration_minutes,
		trial_teacher: teacherProfiles.get(trial.teacher_user_id) ?? null,
		trial_agenda_event_id: trial.agenda_event_id,
		trial_given_at: trial.given_at,
		trial_cancelled_at: trial.cancelled_at,
		trial_room_name: trial.room_name,
	};
}

export function enrichSignupRequestRow(
	row: SignupRequestRowBase,
	optionMap: Map<string, string>,
	trialMap: Map<string, SignupRequestTrialOverlay>,
	teacherProfiles: Map<string, SignupTrialTeacherProfile>,
): SignupRequestRowBase {
	const optionLabel = row.lesson_form_option_id ? (optionMap.get(row.lesson_form_option_id) ?? null) : null;
	return {
		...row,
		option_label: optionLabel,
		...resolveSignupTrialOverlayFields(row.id, trialMap, teacherProfiles),
	};
}

export function collectUniqueOptionIds(rows: SignupRequestRowBase[]): string[] {
	return [...new Set(rows.map((r) => r.lesson_form_option_id).filter((v): v is string => Boolean(v)))];
}

export function collectUniqueOfferingIds(rows: SignupRequestRowBase[]): string[] {
	return [...new Set(rows.map((r) => r.lesson_form_id).filter((v): v is string => Boolean(v)))];
}

export function collectUniqueScheduledClassIds(rows: SignupRequestRowBase[]): string[] {
	return [...new Set(rows.map((r) => r.scheduled_class_id).filter((v): v is string => Boolean(v)))];
}

export function formatSignupScheduledClassLabel(
	scheduledClass: {
		day_of_week: number;
		start_time: string;
	} | null,
): string | null {
	if (!scheduledClass) return null;
	return `${getDayNameFromDbIndex(scheduledClass.day_of_week)}${DATE_TIME_UI_SEPARATOR}${formatTime(scheduledClass.start_time)}`;
}

export function buildOptionLabelMap(
	options: Array<{
		id: string;
		duration_minutes: number;
		frequency: LessonFrequency;
		price_youth_cents: number;
		price_adult_cents: number;
	}> | null,
	dateOfBirth: string | null,
	paymentMode: LessonFormPaymentMode | null,
): Map<string, string> {
	const optionMap = new Map<string, string>();
	for (const option of options ?? []) {
		const tariff = pickAgeTariff(dateOfBirth, formatDateToDb(now()));
		const cents = pickPriceCents(option, tariff) ?? option.price_adult_cents;
		const summary = formatLessonOptionSummary({
			duration_minutes: option.duration_minutes,
			frequency: option.frequency,
			price_euros: cents / 100,
		});
		const suffix = paymentMode === 'one_off' ? ' voor de serie' : ' per les';
		optionMap.set(option.id, `${summary}${suffix}`);
	}
	return optionMap;
}

type TrialMapRow = {
	id: string;
	signup_request_id: string;
	scheduled_date: string;
	scheduled_start_time: string;
	duration_minutes: number;
	teacher_user_id: string;
	agenda_event_id: string | null;
	given_at: string | null;
	cancelled_at: string | null;
	room_name: string;
};

/** Prefer the active (non-cancelled) trial; otherwise keep the first (most recent by query order). */
export function buildTrialMap(trials: TrialMapRow[] | null): Map<string, SignupRequestTrialOverlay> {
	const trialMap = new Map<string, SignupRequestTrialOverlay>();
	for (const trial of trials ?? []) {
		const existing = trialMap.get(trial.signup_request_id);
		if (existing && existing.cancelled_at == null) continue;
		if (existing && trial.cancelled_at != null) continue;
		trialMap.set(trial.signup_request_id, {
			id: trial.id,
			scheduled_date: trial.scheduled_date,
			scheduled_start_time: trial.scheduled_start_time,
			duration_minutes: trial.duration_minutes,
			teacher_user_id: trial.teacher_user_id,
			agenda_event_id: trial.agenda_event_id,
			given_at: trial.given_at,
			cancelled_at: trial.cancelled_at,
			room_name: trial.room_name,
		});
	}
	return trialMap;
}

export function buildTeacherProfileMap(
	profiles: SignupTrialTeacherProfile[] | null,
): Map<string, SignupTrialTeacherProfile> {
	const teacherProfiles = new Map<string, SignupTrialTeacherProfile>();
	for (const profile of profiles ?? []) {
		teacherProfiles.set(profile.user_id, profile);
	}
	return teacherProfiles;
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
	phone_number?: string | null;
	applicant?: SignupApplicantProfile | null;
}): Pick<User, 'first_name' | 'last_name' | 'email' | 'avatar_url' | 'phone_number'> & { user_id?: string } {
	if (row.applicant) {
		return {
			user_id: row.applicant.user_id,
			first_name: row.applicant.first_name,
			last_name: row.applicant.last_name,
			email: row.applicant.email,
			avatar_url: row.applicant.avatar_url,
			phone_number: row.phone_number ?? null,
		};
	}
	return {
		first_name: row.first_name,
		last_name: row.last_name,
		email: row.email,
		avatar_url: null,
		phone_number: row.phone_number ?? null,
	};
}

export function signupParentDisplayProfile(row: {
	parent_name: string | null;
	parent_email: string | null;
	parent_phone_number: string | null;
}): UserOptional {
	return {
		first_name: row.parent_name,
		last_name: null,
		email: row.parent_email,
		avatar_url: null,
		phone_number: row.parent_phone_number,
	};
}

export function collectTeacherUserIds(trialMap: Map<string, { teacher_user_id: string }>): string[] {
	return [...new Set([...trialMap.values()].map((v) => v.teacher_user_id))];
}
