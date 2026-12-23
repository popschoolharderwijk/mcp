export function resolveApproveSignupStatus(createdAgreementId: string | null): 'agreement_created' | 'pending' {
	return createdAgreementId ? 'agreement_created' : 'pending';
}

export function buildApproveSignupSuccessPayload(args: { studentUserId: string; createdAgreementId: string | null }) {
	return {
		student_user_id: args.studentUserId,
		created_agreement_id: args.createdAgreementId,
		status: resolveApproveSignupStatus(args.createdAgreementId),
	};
}

export function buildClassSeatAgreementInsert(args: {
	studentUserId: string;
	scheduledClassId: string;
	lessonTypeId: string;
	lessonFormOptionId: string;
	priceYouthCents: number;
	priceAdultCents: number;
	startDate: string;
	signupSource: string | null;
}) {
	return {
		student_user_id: args.studentUserId,
		scheduled_class_id: args.scheduledClassId,
		lesson_type_id: args.lessonTypeId,
		lesson_form_option_id: args.lessonFormOptionId,
		price_youth_cents: args.priceYouthCents,
		price_adult_cents: args.priceAdultCents,
		start_date: args.startDate,
		signup_source: args.signupSource,
	};
}

export function buildClassSignupApprovalUpdate(args: {
	processedBy: string;
	processedAt: string;
	createdAgreementId: string;
}) {
	return {
		status: 'agreement_created' as const,
		processed_by: args.processedBy,
		processed_at: args.processedAt,
		created_agreement_id: args.createdAgreementId,
	};
}
