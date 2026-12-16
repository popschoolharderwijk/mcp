import { jsonResponse } from '../_shared/http/http.ts';
import type { SignupRequestRow } from './types.ts';

const OPEN_APPROVE_STATUSES = [
	'pending',
	'trial_scheduled',
	'trial_given',
	'agreement_requested',
	'agreement_declined',
] as const;

export function validateSignupRequestStatus(status: SignupRequestRow['status']): Response | null {
	if (!OPEN_APPROVE_STATUSES.includes(status as (typeof OPEN_APPROVE_STATUSES)[number])) {
		return jsonResponse(409, { error: 'Aanmelding is al verwerkt' });
	}
	return null;
}
