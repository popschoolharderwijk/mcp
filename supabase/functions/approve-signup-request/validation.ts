import { jsonResponse, UUID_RE } from '../_shared/http/http.ts';
import type { Body } from './types.ts';

export function validateApproveBody(body: Body): Response | null {
	if (!body.request_id || !UUID_RE.test(body.request_id)) {
		return jsonResponse(400, { error: 'Ongeldig request id' });
	}
	return null;
}
