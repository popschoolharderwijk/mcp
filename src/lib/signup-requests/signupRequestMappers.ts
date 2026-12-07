import type { SignupRequestDetail } from '@/components/students/SignupRequestDialog';
import { supabase } from '@/integrations/supabase/client';
import type { Tables } from '@/integrations/supabase/types';
import { resolveSignupTrialOverlayFields } from '@/lib/signup-requests/signupRequestEnrichmentHelpers';
import {
	EMPTY_SIGNUP_REQUEST_TRIAL_FIELDS,
	loadSignupTrialOverlayMaps,
	type SignupRequestTrialFields,
} from '@/lib/signup-requests/signupRequestsPageHelpers';
import { unwrapRelation } from '@/lib/supabase/unwrapRelationHelpers';

export type SignupRequestDetailWithTrial = SignupRequestDetail & SignupRequestTrialFields;

type SignupRequestRawRow = Tables<'lesson_signup_requests'> & {
	lesson_types: { name: string; is_group_lesson?: boolean } | { name: string; is_group_lesson?: boolean }[] | null;
	lesson_groups: { name: string } | { name: string }[] | null;
};

function mapSignupRequestDetail(row: SignupRequestRawRow): SignupRequestDetailWithTrial {
	const lessonType = unwrapRelation(row.lesson_types);
	const lessonGroup = unwrapRelation(row.lesson_groups);
	return {
		id: row.id,
		first_name: row.first_name,
		last_name: row.last_name,
		email: row.email,
		phone_number: row.phone_number,
		parent_name: row.parent_name,
		parent_email: row.parent_email,
		parent_phone_number: row.parent_phone_number,
		date_of_birth: row.date_of_birth,
		notes: row.notes,
		status: row.status,
		created_at: row.created_at,
		processed_at: row.processed_at,
		lesson_type_name: lessonType?.name ?? null,
		lesson_group_name: lessonGroup?.name ?? null,
		...EMPTY_SIGNUP_REQUEST_TRIAL_FIELDS,
	};
}

async function attachTrialsToSignupDetails(
	details: SignupRequestDetailWithTrial[],
): Promise<SignupRequestDetailWithTrial[]> {
	if (details.length === 0) return details;
	const { trialMap, teacherProfiles } = await loadSignupTrialOverlayMaps(details.map((detail) => detail.id));
	return details.map((detail) => ({
		...detail,
		...resolveSignupTrialOverlayFields(detail.id, trialMap, teacherProfiles),
	}));
}

export async function fetchSignupRequestsByEmail(email: string): Promise<SignupRequestDetailWithTrial[]> {
	const { data, error } = await supabase
		.from('lesson_signup_requests')
		.select('*, lesson_types(name), lesson_groups(name)')
		.ilike('email', email.trim())
		.neq('status', 'awaiting_confirmation')
		.order('created_at', { ascending: false });

	if (error) {
		console.error('Error loading signup requests:', error);
		return [];
	}

	return attachTrialsToSignupDetails((data ?? []).map((row) => mapSignupRequestDetail(row as SignupRequestRawRow)));
}

export async function fetchSignupRequestsByEmails(
	emails: string[],
): Promise<Map<string, SignupRequestDetailWithTrial[]>> {
	if (emails.length === 0) {
		return new Map();
	}

	const emailFilter = [...new Set(emails.map((value) => value.trim().toLowerCase()).filter(Boolean))]
		.map((value) => `email.ilike."${value.replace(/"/g, '')}"`)
		.join(',');
	if (!emailFilter) {
		return new Map();
	}
	const { data, error } = await supabase
		.from('lesson_signup_requests')
		.select('*, lesson_types(name), lesson_groups(name)')
		.or(emailFilter)
		.neq('status', 'awaiting_confirmation');

	if (error) {
		console.error('Error loading signup requests:', error);
		return new Map();
	}

	const details = await attachTrialsToSignupDetails(
		(data ?? []).map((row) => mapSignupRequestDetail(row as SignupRequestRawRow)),
	);
	const map = new Map<string, SignupRequestDetailWithTrial[]>();
	for (const detail of details) {
		const key = detail.email.trim().toLowerCase();
		const arr = map.get(key) ?? [];
		arr.push(detail);
		map.set(key, arr);
	}
	return map;
}
