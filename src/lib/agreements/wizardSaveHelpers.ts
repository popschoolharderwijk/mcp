import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import { sendAgreementCreatedMails } from '@/lib/email/sendAgreementCreatedMails';
import type { AgreementTableRow, LessonFrequency } from '@/types/lesson-agreements';

export type WizardSaveForm = {
	studentUserId: string | null;
	lessonTypeId: string | null;
	teacherUserId: string | null;
	slot: SlotWithStatus | null;
	partnerStudentUserId: string | null;
	selectedOptionSnapshot: {
		duration_minutes: number;
		frequency: LessonFrequency;
		price_per_lesson: number;
	} | null;
	startDate: string;
	endDate: string;
};

type ValidatedWizardSaveForm = WizardSaveForm & {
	studentUserId: string;
	lessonTypeId: string;
	teacherUserId: string;
	slot: SlotWithStatus;
};

type ValidatedDuoSaveForm = ValidatedWizardSaveForm & {
	partnerStudentUserId: string;
	selectedOptionSnapshot: NonNullable<WizardSaveForm['selectedOptionSnapshot']>;
};

type AgreementUpsertPayload = {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
	start_date: string;
	end_date: string | null;
};

type AgreementUpsertResult = {
	data: { id: string } | null;
	error: { message: string } | null;
};

function normalizeSlotStartTime(startTime: string): string {
	return startTime.includes(':') ? startTime : `${startTime}:00`;
}

function validateRequiredSaveFields(form: WizardSaveForm): form is ValidatedWizardSaveForm {
	if (
		!form.studentUserId ||
		!form.lessonTypeId ||
		!form.teacherUserId ||
		!form.slot ||
		form.slot.status === 'occupied'
	) {
		toast.error('Selecteer alle verplichte velden');
		return false;
	}
	return true;
}

function validateDuoSaveForm(form: ValidatedWizardSaveForm): form is ValidatedDuoSaveForm {
	if (!form.partnerStudentUserId || form.partnerStudentUserId === form.studentUserId) {
		toast.error('Kies een duo-partner (verschillende leerling)');
		return false;
	}
	if (!form.selectedOptionSnapshot) {
		toast.error('Selecteer een lesoptie');
		return false;
	}
	return true;
}

function buildAgreementUpsertPayload(form: ValidatedWizardSaveForm, timeValue: string): AgreementUpsertPayload {
	return {
		teacher_user_id: form.teacherUserId,
		day_of_week: form.slot.day_of_week,
		start_time: timeValue,
		start_date: form.startDate,
		end_date: form.endDate || null,
	};
}

async function resolveCurrentUserId(): Promise<string | null> {
	const { data } = await supabase.auth.getUser();
	return data.user?.id ?? null;
}

async function resolveAgreementSignupSource(fromRequestId: string | null): Promise<'public_form' | 'staff'> {
	if (!fromRequestId) return 'staff';
	const { data } = await supabase
		.from('lesson_signup_requests')
		.select('signup_source')
		.eq('id', fromRequestId)
		.maybeSingle();
	return data?.signup_source === 'staff' ? 'staff' : 'public_form';
}

async function markSignupAgreementCreated(fromRequestId: string, agreementId: string): Promise<void> {
	const processedBy = await resolveCurrentUserId();
	const { error } = await supabase
		.from('lesson_signup_requests')
		.update({
			status: 'agreement_created',
			processed_at: new Date().toISOString(),
			processed_by: processedBy,
			created_agreement_id: agreementId,
		})
		.eq('id', fromRequestId);
	if (error) {
		throw error;
	}
}

async function createAndNotifyDuoAgreements(params: {
	form: ValidatedDuoSaveForm;
	fromRequestId: string | null;
	returnTo: string | null;
	navigate: NavigateFunction;
}): Promise<boolean> {
	const { form, fromRequestId, returnTo, navigate } = params;

	const { data: duoData, error: duoErr } = await supabase.functions.invoke<{
		agreement_ids: string[];
		duo_pair_id: string;
	}>('create-duo-agreements', {
		body: await buildCreateDuoAgreementsBody(form, fromRequestId),
	});

	if (duoErr || !duoData?.agreement_ids?.length) {
		toast.error(duoErr?.message ?? 'Fout bij aanmaken duo-overeenkomsten');
		return false;
	}

	if (fromRequestId) {
		try {
			await markSignupAgreementCreated(fromRequestId, duoData.agreement_ids[0]);
		} catch {
			toast.error('Overeenkomst gemaakt, maar aanmelding kon niet worden bijgewerkt');
			return false;
		}
	}

	const mailResults = await Promise.all(
		duoData.agreement_ids.map(async (aid) => {
			const result = await sendAgreementCreatedMails(aid);
			return { error: result.studentSent ? null : new Error('mail failed') };
		}),
	);
	const failedInvites = countFailedFunctionInvokes(mailResults);
	const notifyMessage = resolveDuoAgreementsNotifyMessage(failedInvites);
	if (notifyMessage.type === 'warning') {
		toast.warning(notifyMessage.message);
	} else {
		toast.success(notifyMessage.message);
	}
	navigate(getAgreementSavedNavigatePath(fromRequestId, returnTo, null));
	return true;
}

async function upsertWizardAgreement(
	agreement: AgreementTableRow | null,
	form: ValidatedWizardSaveForm,
	payload: AgreementUpsertPayload,
	fromRequestId: string | null,
): Promise<AgreementUpsertResult> {
	if (agreement) {
		return supabase.from('lesson_agreements').update(payload).eq('id', agreement.id).select('id').maybeSingle();
	}

	const signupSource = await resolveAgreementSignupSource(fromRequestId);
	return supabase
		.from('lesson_agreements')
		.insert({
			...payload,
			student_user_id: form.studentUserId,
			lesson_type_id: form.lessonTypeId,
			duration_minutes: form.selectedOptionSnapshot?.duration_minutes ?? 30,
			frequency: form.selectedOptionSnapshot?.frequency ?? 'weekly',
			price_per_lesson: form.selectedOptionSnapshot?.price_per_lesson ?? 30,
			is_active: true,
			signup_source: signupSource,
		})
		.select('id')
		.single();
}

async function handleNewAgreementSideEffects(params: {
	agreementId: string;
	fromRequestId: string | null;
}): Promise<void> {
	const { agreementId, fromRequestId } = params;

	if (fromRequestId) {
		await markSignupAgreementCreated(fromRequestId, agreementId);
	}

	// Confirmation emails to student and teacher (best-effort; does not block the flow).
	await sendAgreementCreatedMails(agreementId);
}

function showAgreementSavedToast(isEdit: boolean): void {
	toast.success(isEdit ? 'Overeenkomst bijgewerkt' : 'Overeenkomst toegevoegd');
}

function getAgreementSavedNavigatePath(
	fromRequestId: string | null,
	returnTo: string | null,
	savedAgreementId: string | null,
): string {
	if (returnTo === '/trial-lessons' || returnTo === '/signup-requests') return returnTo;
	if (fromRequestId) return '/signup-requests';
	if (savedAgreementId) return `/agreements/${savedAgreementId}`;
	return '/agreements';
}

function resolveWizardAgreementUpsertErrorMessage(message: string): string {
	return message.includes('unique') ? 'Deze combinatie bestaat al' : 'Fout bij opslagen';
}

type WizardAgreementSaveParams = {
	form: WizardSaveForm;
	agreement: AgreementTableRow | null;
	isDuoLesson: boolean;
	fromRequestId: string | null;
	returnTo: string | null;
	navigate: NavigateFunction;
};

export async function saveWizardAgreement(params: WizardAgreementSaveParams): Promise<boolean> {
	const { form, agreement, isDuoLesson, fromRequestId, returnTo, navigate } = params;

	if (!validateRequiredSaveFields(form)) return false;

	const timeValue = normalizeSlotStartTime(form.slot.start_time);

	if (!agreement && isDuoLesson) {
		if (!validateDuoSaveForm(form)) return false;
		return createAndNotifyDuoAgreements({ form, fromRequestId, returnTo, navigate });
	}

	const payload = buildAgreementUpsertPayload(form, timeValue);
	const insertResult = await upsertWizardAgreement(agreement, form, payload, fromRequestId);

	if (insertResult.error) {
		toast.error(resolveWizardAgreementUpsertErrorMessage(insertResult.error.message));
		return false;
	}

	const isNew = !agreement;
	const agreementId = insertResult.data?.id;
	if (isNew && agreementId) {
		try {
			await handleNewAgreementSideEffects({ agreementId, fromRequestId });
		} catch {
			toast.error('Overeenkomst gemaakt, maar aanmelding kon niet worden bijgewerkt');
			return false;
		}
	}

	showAgreementSavedToast(!isNew);
	navigate(
		getAgreementSavedNavigatePath(fromRequestId, returnTo, isNew ? null : (agreementId ?? agreement?.id ?? null)),
	);
	return true;
}

async function buildCreateDuoAgreementsBody(form: ValidatedDuoSaveForm, fromRequestId: string | null) {
	const timeValue = normalizeSlotStartTime(form.slot.start_time);
	const snapshot = form.selectedOptionSnapshot;
	const origin = await resolveAgreementSignupSource(fromRequestId);
	return {
		student_user_id_a: form.studentUserId,
		student_user_id_b: form.partnerStudentUserId,
		teacher_user_id: form.teacherUserId,
		lesson_type_id: form.lessonTypeId,
		day_of_week: form.slot.day_of_week,
		start_time: timeValue,
		duration_minutes: snapshot.duration_minutes,
		frequency: snapshot.frequency,
		price_per_lesson: snapshot.price_per_lesson,
		start_date: form.startDate,
		end_date: form.endDate || null,
		signup_source: origin === 'staff' || !fromRequestId ? 'staff_duo' : 'public_form',
	};
}

function countFailedFunctionInvokes(results: { error: unknown }[]): number {
	return results.filter((result) => result.error).length;
}

function resolveDuoAgreementsNotifyMessage(failedInvites: number): { type: 'success' | 'warning'; message: string } {
	if (failedInvites > 0) {
		return {
			type: 'warning',
			message: `Duo-overeenkomsten opgeslagen, maar ${failedInvites} betaaluitnodiging(en) konden niet worden verstuurd`,
		};
	}
	return {
		type: 'success',
		message: 'Duo-overeenkomsten toegevoegd — betaaluitnodigingen verstuurd',
	};
}
