import { beginAuthenticatedPostRequest, jsonResponse } from '../_shared/http/http.ts';
import { ensureStudentUser } from '../_shared/signup/ensureStudentUser.ts';
import { createSupabaseClients, requireAdminUser } from '../_shared/supabase.ts';
import { buildApproveSignupSuccessPayload, resolveTargetGroupId } from './approveSignupRequestHelpers.ts';
import { enrollGroupSignup } from './enrollGroupSignup.ts';
import { loadSignupRequest } from './loadSignupRequest.ts';
import type { Body, SignupRequestRow } from './types.ts';
import { validateApproveBody } from './validation.ts';

async function enrollIfTargetGroup(
	admin: ReturnType<typeof createSupabaseClients>['admin'],
	targetGroupId: string | null,
	args: {
		reqRow: SignupRequestRow;
		studentUserId: string;
		processedBy: string;
	},
): Promise<{ ok: true; createdAgreementId: string | null } | { ok: false; response: Response }> {
	if (!targetGroupId) return { ok: true, createdAgreementId: null };

	const enrolled = await enrollGroupSignup(admin, {
		reqRow: args.reqRow,
		studentUserId: args.studentUserId,
		targetGroupId,
		processedBy: args.processedBy,
	});
	if (!enrolled.ok) return enrolled;
	return { ok: true, createdAgreementId: enrolled.createdAgreementId };
}

async function processApproveSignupRequest(
	admin: ReturnType<typeof createSupabaseClients>['admin'],
	body: Body,
	processedBy: string,
): Promise<Response> {
	const loaded = await loadSignupRequest(admin, body.request_id);
	if (!loaded.ok) return loaded.response;

	const ensured = await ensureStudentUser(
		admin,
		{
			email: loaded.row.email,
			first_name: loaded.row.first_name,
			last_name: loaded.row.last_name,
			phone_number: loaded.row.phone_number,
			date_of_birth: loaded.row.date_of_birth,
			parent_name: loaded.row.parent_name,
			parent_email: loaded.row.parent_email,
			parent_phone_number: loaded.row.parent_phone_number,
		},
		{ requireExistingStudent: true },
	);
	if (!ensured.ok) return ensured.response;

	const targetGroupId = resolveTargetGroupId(body.override_lesson_group_id, loaded.row.lesson_group_id);
	const enrollment = await enrollIfTargetGroup(admin, targetGroupId, {
		reqRow: loaded.row,
		studentUserId: ensured.studentUserId,
		processedBy,
	});
	if (!enrollment.ok) return enrollment.response;

	return jsonResponse(
		200,
		buildApproveSignupSuccessPayload({
			studentUserId: ensured.studentUserId,
			createdAgreementId: enrollment.createdAgreementId,
			targetGroupId,
		}),
	);
}

async function executeApproveSignupRequest(authHeader: string, body: Body): Promise<Response> {
	const validationError = validateApproveBody(body);
	if (validationError) return validationError;

	const { userClient, admin } = createSupabaseClients(authHeader);
	const authn = await requireAdminUser(userClient);
	if (!authn.ok) return authn.response;

	return processApproveSignupRequest(admin, body, authn.user.id);
}

export async function handleApproveSignupRequest(req: Request): Promise<Response> {
	const begun = await beginAuthenticatedPostRequest<Body>(req);
	if (!begun.ok) return begun.response;
	return executeApproveSignupRequest(begun.authHeader, begun.body);
}
