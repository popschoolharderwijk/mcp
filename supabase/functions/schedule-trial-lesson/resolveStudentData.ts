import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { jsonResponse } from '../_shared/http/http.ts';
import {
	fromRequestBody,
	fromSignupRequest,
	isSignupRequestEligibleForTrialScheduling,
} from './resolveStudentDataHelpers.ts';
import type { Body, ResolvedStudentData, SignupRequestRow } from './types.ts';

async function resolveFromSignupRequest(
	admin: SupabaseClient,
	body: Body,
): Promise<{ ok: true; data: ResolvedStudentData } | { ok: false; response: Response }> {
	const { data: req } = await admin
		.from('lesson_signup_requests')
		.select(
			'id, status, email, first_name, last_name, phone_number, date_of_birth, parent_name, parent_email, parent_phone_number, lesson_type_id, lesson_form_id, lesson_form_option_id, scheduled_class_id',
		)
		.eq('id', body.signup_request_id)
		.maybeSingle();

	if (!req) return { ok: false, response: jsonResponse(404, { error: 'Aanmelding niet gevonden' }) };
	if (!isSignupRequestEligibleForTrialScheduling(req.status)) {
		return { ok: false, response: jsonResponse(409, { error: 'Aanmelding is al verwerkt' }) };
	}
	return { ok: true, data: fromSignupRequest(req as SignupRequestRow, body) };
}

async function resolveLooseStudent(
	admin: SupabaseClient,
	body: Body,
): Promise<{ ok: true; data: ResolvedStudentData }> {
	const fromBody = fromRequestBody(body);
	if (fromBody.studentDob || !fromBody.studentEmail) {
		return { ok: true, data: fromBody as ResolvedStudentData };
	}

	const { data: profile } = await admin
		.from('profiles')
		.select('date_of_birth')
		.eq('email', fromBody.studentEmail)
		.maybeSingle();
	const profileDob = profile == null ? null : profile.date_of_birth;

	return {
		ok: true,
		data: {
			...fromBody,
			studentDob: profileDob,
		} as ResolvedStudentData,
	};
}

export async function resolveStudentData(
	admin: SupabaseClient,
	body: Body,
): Promise<{ ok: true; data: ResolvedStudentData } | { ok: false; response: Response }> {
	if (body.signup_request_id) return resolveFromSignupRequest(admin, body);
	return resolveLooseStudent(admin, body);
}
