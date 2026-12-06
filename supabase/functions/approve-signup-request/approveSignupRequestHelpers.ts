export function resolveTargetGroupId(
	overrideLessonGroupId: string | null | undefined,
	requestLessonGroupId: string | null,
): string | null {
	return overrideLessonGroupId ?? requestLessonGroupId;
}

export function resolveApproveSignupStatus(targetGroupId: string | null): 'agreement_created' | 'pending' {
	return targetGroupId ? 'agreement_created' : 'pending';
}

export function buildApproveSignupSuccessPayload(args: {
	studentUserId: string;
	createdAgreementId: string | null;
	targetGroupId: string | null;
}) {
	return {
		student_user_id: args.studentUserId,
		created_agreement_id: args.createdAgreementId,
		status: resolveApproveSignupStatus(args.targetGroupId),
	};
}
