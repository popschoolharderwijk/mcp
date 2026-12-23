import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
	classHasFreeSeat,
	classReadyToActivate,
	isClassOpenForSeating,
	peakOverlappingClassSeats,
	resolveAgreementSeatStartDate,
} from '../_shared/classes/scheduledClassOccupancyHelpers.ts';
import { beginAuthenticatedPostRequest, jsonResponse } from '../_shared/http/http.ts';
import { ensureStudentUser } from '../_shared/signup/ensureStudentUser.ts';
import { createSupabaseClients, requireAdminUser } from '../_shared/supabase.ts';
import {
	buildApproveSignupSuccessPayload,
	buildClassSeatAgreementInsert,
	buildClassSignupApprovalUpdate,
} from './approveSignupRequestHelpers.ts';
import { loadSignupRequest } from './loadSignupRequest.ts';
import type { Body, SignupRequestRow } from './types.ts';
import { validateApproveBody } from './validation.ts';

type ClassForSeat = {
	id: string;
	lesson_type_id: string;
	lesson_form_option_id: string;
	price_youth_cents: number;
	price_adult_cents: number;
	start_date: string;
	min_participants: number;
	max_participants: number;
	class_status: string;
};

async function loadClassForSeat(admin: SupabaseClient, scheduledClassId: string): Promise<ClassForSeat | null> {
	const { data } = await admin
		.from('scheduled_classes')
		.select(
			'id, lesson_type_id, lesson_form_option_id, price_youth_cents, price_adult_cents, start_date, min_participants, max_participants, class_status',
		)
		.eq('id', scheduledClassId)
		.maybeSingle();
	return data;
}

function classOpenForSeat(scheduledClass: ClassForSeat | null): scheduledClass is ClassForSeat {
	if (!scheduledClass) return false;
	return isClassOpenForSeating(scheduledClass.class_status);
}

async function loadOpenClassForSeat(
	admin: SupabaseClient,
	scheduledClassId: string | null,
): Promise<{ scheduledClassId: string; scheduledClass: ClassForSeat } | null> {
	if (!scheduledClassId) return null;
	const scheduledClass = await loadClassForSeat(admin, scheduledClassId);
	if (!classOpenForSeat(scheduledClass)) return null;
	if (!scheduledClass) return null;
	return { scheduledClassId, scheduledClass };
}

async function insertClassSeatAgreement(
	admin: SupabaseClient,
	studentUserId: string,
	scheduledClassId: string | null,
	scheduledClass: ClassForSeat,
	today: string,
): Promise<{ id: string } | null> {
	if (!scheduledClassId) return null;
	const { data: agreement, error } = await admin
		.from('lesson_agreements')
		.insert(
			buildClassSeatAgreementInsert({
				studentUserId,
				scheduledClassId,
				lessonTypeId: scheduledClass.lesson_type_id,
				lessonFormOptionId: scheduledClass.lesson_form_option_id,
				priceYouthCents: scheduledClass.price_youth_cents,
				priceAdultCents: scheduledClass.price_adult_cents,
				startDate: resolveAgreementSeatStartDate(today, scheduledClass.start_date),
				signupSource: 'signup_request',
			}),
		)
		.select('id')
		.single();
	if (error) {
		console.error('class seat agreement insert', error);
		return null;
	}
	if (!agreement) return null;
	return agreement;
}

async function loadOpenSeatRanges(
	admin: SupabaseClient,
	scheduledClassId: string,
	today: string,
): Promise<Array<{ id: string; start_date: string; end_date: string | null }>> {
	const { data } = await admin
		.from('lesson_agreements')
		.select('id, start_date, end_date')
		.eq('scheduled_class_id', scheduledClassId);
	return (data ?? []).filter((row) => !row.end_date || row.end_date >= today);
}

async function activateClassWhenMinReached(
	admin: SupabaseClient,
	scheduledClass: { id: string; min_participants: number; class_status: string },
	today: string,
): Promise<boolean> {
	if (scheduledClass.class_status === 'active') return true;
	const peak = peakOverlappingClassSeats(await loadOpenSeatRanges(admin, scheduledClass.id, today));
	if (!classReadyToActivate(peak, scheduledClass.min_participants, scheduledClass.class_status)) {
		return false;
	}
	const { error } = await admin
		.from('scheduled_classes')
		.update({ class_status: 'active' })
		.eq('id', scheduledClass.id);
	return !error;
}

async function issuePaymentInvites(authHeader: string, agreementIds: string[]): Promise<void> {
	const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
	for (const agreementId of agreementIds) {
		const response = await fetch(`${supabaseUrl}/functions/v1/issue-payment-link`, {
			method: 'POST',
			headers: {
				Authorization: authHeader,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({ lesson_agreement_id: agreementId, notify_teacher: true }),
		});
		if (!response.ok) {
			console.error('issue-payment-link after class seat', agreementId, response.status);
		}
	}
}

function blockedClassSeat(): { createdAgreementId: null; seatBlocked: true } {
	return { createdAgreementId: null, seatBlocked: true };
}

async function seatSignupOnOpenClass(
	admin: SupabaseClient,
	args: {
		reqRow: SignupRequestRow;
		studentUserId: string;
		processedBy: string;
		authHeader: string;
		scheduledClassId: string;
	},
): Promise<{ createdAgreementId: string | null; seatBlocked: boolean }> {
	const openClass = await loadOpenClassForSeat(admin, args.scheduledClassId);
	if (!openClass) return blockedClassSeat();

	const today = new Date().toISOString().slice(0, 10);
	const wasActive = openClass.scheduledClass.class_status === 'active';
	const openSeats = await loadOpenSeatRanges(admin, openClass.scheduledClassId, today);
	const seatsTaken = peakOverlappingClassSeats(openSeats);
	if (!classHasFreeSeat(seatsTaken, openClass.scheduledClass.max_participants)) {
		return blockedClassSeat();
	}

	const agreement = await insertClassSeatAgreement(
		admin,
		args.studentUserId,
		openClass.scheduledClassId,
		openClass.scheduledClass,
		today,
	);
	if (!agreement) return blockedClassSeat();

	await admin
		.from('lesson_signup_requests')
		.update(
			buildClassSignupApprovalUpdate({
				processedBy: args.processedBy,
				processedAt: new Date().toISOString(),
				createdAgreementId: agreement.id,
			}),
		)
		.eq('id', args.reqRow.id);

	await inviteSeatedAgreementsIfClassActive({
		admin,
		scheduledClass: openClass.scheduledClass,
		scheduledClassId: openClass.scheduledClassId,
		today,
		wasActive,
		agreementId: agreement.id,
		authHeader: args.authHeader,
	});

	return { createdAgreementId: agreement.id, seatBlocked: false };
}

async function seatSignupOnClass(
	admin: SupabaseClient,
	args: {
		reqRow: SignupRequestRow;
		studentUserId: string;
		processedBy: string;
		authHeader: string;
	},
): Promise<{ createdAgreementId: string | null; seatBlocked: boolean }> {
	const scheduledClassId = args.reqRow.scheduled_class_id;
	if (!scheduledClassId) {
		return { createdAgreementId: null, seatBlocked: false };
	}
	return seatSignupOnOpenClass(admin, { ...args, scheduledClassId });
}

async function inviteSeatedAgreementsIfClassActive(params: {
	admin: SupabaseClient;
	scheduledClass: { id: string; min_participants: number; class_status: string };
	scheduledClassId: string;
	today: string;
	wasActive: boolean;
	agreementId: string;
	authHeader: string;
}): Promise<void> {
	const classActive = await activateClassWhenMinReached(params.admin, params.scheduledClass, params.today);
	if (!classActive) return;
	const mailIds = await paymentInviteAgreementIds(params);
	await issuePaymentInvites(params.authHeader, mailIds);
}

async function paymentInviteAgreementIds(params: {
	admin: SupabaseClient;
	scheduledClassId: string;
	today: string;
	wasActive: boolean;
	agreementId: string;
}): Promise<string[]> {
	if (params.wasActive) return [params.agreementId];
	return (await loadOpenSeatRanges(params.admin, params.scheduledClassId, params.today)).map((row) => row.id);
}

async function processApproveSignupRequest(
	admin: ReturnType<typeof createSupabaseClients>['admin'],
	body: Body,
	processedBy: string,
	authHeader: string,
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

	const enrollment = await seatSignupOnClass(admin, {
		reqRow: loaded.row,
		studentUserId: ensured.studentUserId,
		processedBy,
		authHeader,
	});
	if (enrollment.seatBlocked) {
		return jsonResponse(409, { error: 'Klas is vol of gesloten' });
	}

	return jsonResponse(
		200,
		buildApproveSignupSuccessPayload({
			studentUserId: ensured.studentUserId,
			createdAgreementId: enrollment.createdAgreementId,
		}),
	);
}

async function executeApproveSignupRequest(authHeader: string, body: Body): Promise<Response> {
	const validationError = validateApproveBody(body);
	if (validationError) return validationError;

	const { userClient, admin } = createSupabaseClients(authHeader);
	const authn = await requireAdminUser(userClient);
	if (!authn.ok) return authn.response;

	return processApproveSignupRequest(admin, body, authn.user.id, authHeader);
}

export async function handleApproveSignupRequest(req: Request): Promise<Response> {
	const begun = await beginAuthenticatedPostRequest<Body>(req);
	if (!begun.ok) return begun.response;
	return executeApproveSignupRequest(begun.authHeader, begun.body);
}
