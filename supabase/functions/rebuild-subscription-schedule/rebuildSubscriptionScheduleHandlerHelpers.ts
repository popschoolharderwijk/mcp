import { authenticatePrivilegedPostRequest } from '../_shared/supabase.ts';
import { validateRebuildScheduleBody } from './validation.ts';

export async function authenticateRebuildScheduleRequest(req: Request) {
	return authenticatePrivilegedPostRequest<{ lesson_agreement_id?: string; lesson_type_id?: string }>(
		req,
		validateRebuildScheduleBody,
	);
}
