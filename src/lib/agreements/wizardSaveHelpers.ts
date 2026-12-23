import type { NavigateFunction } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import {
	activateClassIfReady,
	createScheduledClass,
	insertAgreementOnClass,
	loadOpenClassSeatRanges,
} from '@/lib/agreements/createScheduledClass';
import { classRoomSaveErrorForLessonForm } from '@/lib/classes/classRoomLoad';
import { sendAgreementCreatedMails } from '@/lib/email/sendAgreementCreatedMails';
import type { LessonFrequency } from '@/types/lesson-agreements';

export type WizardSaveForm = {
	studentUserId: string | null;
	studentUserIds?: string[];
	lessonTypeId: string | null;
	lessonFormId: string | null;
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
	teacherUserId: string | null;
	slot: SlotWithStatus | null;
	roomId: string | null;
	partnerStudentUserId: string | null;
	selectedOptionSnapshot: {
		id?: string;
		duration_minutes: number;
		frequency: LessonFrequency;
		price_youth_cents?: number;
		price_adult_cents?: number;
	} | null;
	startDate: string;
	endDate: string;
};

type ValidatedWizardSaveForm = WizardSaveForm & {
	studentUserId: string;
	lessonTypeId: string;
	lessonFormId: string;
	teacherUserId: string;
	slot: SlotWithStatus;
};

function normalizeSlotStartTime(startTime: string): string {
	return startTime.includes(':') ? startTime : `${startTime}:00`;
}

function seatedStudentIds(form: WizardSaveForm): string[] {
	if (form.studentUserIds && form.studentUserIds.length > 0) {
		return [...new Set(form.studentUserIds)];
	}
	const ids: string[] = [];
	if (form.studentUserId) ids.push(form.studentUserId);
	if (form.partnerStudentUserId && form.partnerStudentUserId !== form.studentUserId) {
		ids.push(form.partnerStudentUserId);
	}
	return ids;
}

function validateRequiredSaveFields(form: WizardSaveForm): form is ValidatedWizardSaveForm {
	if (!form.studentUserId || !form.lessonTypeId || !form.lessonFormId) {
		toast.error('Selecteer alle verplichte velden');
		return false;
	}
	if (form.scheduledClassId) return true;
	if (!form.teacherUserId || !form.slot || form.slot.status === 'occupied' || !form.lessonFormOptionId) {
		toast.error('Selecteer alle verplichte velden');
		return false;
	}
	return true;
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

async function resolveLessonFormOptionId(form: ValidatedWizardSaveForm): Promise<string | null> {
	if (form.lessonFormOptionId) return form.lessonFormOptionId;
	if (form.selectedOptionSnapshot?.id) return form.selectedOptionSnapshot.id;
	if (!form.selectedOptionSnapshot) return null;
	const { data } = await supabase
		.from('lesson_form_options')
		.select('id')
		.eq('lesson_form_id', form.lessonFormId)
		.eq('duration_minutes', form.selectedOptionSnapshot.duration_minutes)
		.eq('frequency', form.selectedOptionSnapshot.frequency)
		.maybeSingle();
	return data?.id ?? null;
}

async function sendMailsForClassAgreements(agreementIds: string[]): Promise<void> {
	for (const agreementId of agreementIds) {
		await sendAgreementCreatedMails(agreementId);
	}
}

function getAgreementSavedNavigatePath(fromRequestId: string | null, returnTo: string | null): string {
	if (returnTo === '/trial-lessons' || returnTo === '/signup-requests') return returnTo;
	if (fromRequestId) return '/signup-requests';
	return '/agreements';
}

type WizardAgreementSaveParams = {
	form: WizardSaveForm;
	fromRequestId: string | null;
	returnTo: string | null;
	navigate: NavigateFunction;
};

function wizardSaveEndDate(endDate: string): string | null {
	if (!endDate) return null;
	return endDate;
}

function wizardSaveDurationMinutes(form: ValidatedWizardSaveForm): number {
	const duration = form.selectedOptionSnapshot?.duration_minutes;
	if (duration == null) return 30;
	return duration;
}

async function createWizardClassIfNeeded(form: ValidatedWizardSaveForm): Promise<string | null> {
	if (form.scheduledClassId) return form.scheduledClassId;
	const lessonFormOptionId = await resolveLessonFormOptionId(form);
	if (!lessonFormOptionId) {
		toast.error('Selecteer een lesoptie');
		return null;
	}
	const roomError = await classRoomSaveErrorForLessonForm({
		lessonFormId: form.lessonFormId,
		roomId: form.roomId,
		dayOfWeek: form.slot.day_of_week,
		startTime: normalizeSlotStartTime(form.slot.start_time),
		durationMinutes: wizardSaveDurationMinutes(form),
		startDate: form.startDate,
		endDate: wizardSaveEndDate(form.endDate),
	});
	if (roomError) {
		toast.error(roomError);
		return null;
	}
	const created = await createScheduledClass({
		lessonTypeId: form.lessonTypeId,
		lessonFormId: form.lessonFormId,
		lessonFormOptionId,
		teacherUserId: form.teacherUserId,
		dayOfWeek: form.slot.day_of_week,
		startTime: normalizeSlotStartTime(form.slot.start_time),
		startDate: form.startDate,
		endDate: wizardSaveEndDate(form.endDate),
		roomId: form.roomId,
	});
	if ('error' in created) {
		toast.error(created.error);
		return null;
	}
	return created.id;
}

async function insertWizardAgreements(params: {
	studentIds: string[];
	classId: string;
	lessonTypeId: string;
	lessonFormOptionId: string;
	startDate: string;
	endDate: string | null;
	signupSource: 'public_form' | 'staff';
}): Promise<{ agreementIds: string[]; error: string | null }> {
	const agreementIds: string[] = [];
	for (const studentUserId of params.studentIds) {
		const inserted = await insertAgreementOnClass({
			studentUserId,
			scheduledClassId: params.classId,
			lessonTypeId: params.lessonTypeId,
			lessonFormOptionId: params.lessonFormOptionId,
			startDate: params.startDate,
			endDate: params.endDate,
			signupSource: params.signupSource,
		});
		if ('error' in inserted) {
			return { agreementIds, error: inserted.error };
		}
		agreementIds.push(inserted.id);
	}
	return { agreementIds, error: null };
}

async function rollbackWizardSave(params: {
	agreementIds: string[];
	classId: string;
	createdNewClass: boolean;
}): Promise<void> {
	if (params.agreementIds.length > 0) {
		await supabase.from('lesson_agreements').delete().in('id', params.agreementIds);
	}
	if (params.createdNewClass) {
		await supabase.from('scheduled_classes').delete().eq('id', params.classId);
	}
}

async function finishWizardAgreementSave(params: {
	agreementIds: string[];
	classId: string;
	wasActive: boolean;
	fromRequestId: string | null;
	returnTo: string | null;
	navigate: NavigateFunction;
}): Promise<boolean> {
	const classActive = await activateClassIfReady(params.classId);
	try {
		if (params.fromRequestId && params.agreementIds[0]) {
			await markSignupAgreementCreated(params.fromRequestId, params.agreementIds[0]);
		}
		if (classActive) {
			const mailIds = params.wasActive
				? params.agreementIds
				: (await loadOpenClassSeatRanges(params.classId)).map((row) => row.id);
			await sendMailsForClassAgreements(mailIds);
		}
	} catch {
		toast.error('Overeenkomst gemaakt, maar aanmelding kon niet worden bijgewerkt');
		return false;
	}
	toast.success(
		classActive ? 'Overeenkomst toegevoegd' : 'Leerling geplaatst; de klas start zodra het minimum is bereikt',
	);
	params.navigate(getAgreementSavedNavigatePath(params.fromRequestId, params.returnTo));
	return true;
}

export async function saveWizardAgreement(params: WizardAgreementSaveParams): Promise<boolean> {
	const { form, fromRequestId, returnTo, navigate } = params;
	if (!validateRequiredSaveFields(form)) return false;

	const studentIds = seatedStudentIds(form);
	if (studentIds.length < 1) {
		toast.error('Selecteer alle verplichte velden');
		return false;
	}

	const createdNewClass = !form.scheduledClassId;
	const classId = await createWizardClassIfNeeded(form);
	if (!classId) return false;

	const { data: cls } = await supabase
		.from('scheduled_classes')
		.select('lesson_form_option_id, lesson_type_id, class_status')
		.eq('id', classId)
		.single();
	if (!cls) {
		await rollbackWizardSave({ agreementIds: [], classId, createdNewClass });
		toast.error('Klas niet gevonden');
		return false;
	}

	const inserted = await insertWizardAgreements({
		studentIds,
		classId,
		lessonTypeId: cls.lesson_type_id,
		lessonFormOptionId: cls.lesson_form_option_id,
		startDate: form.startDate,
		endDate: form.endDate || null,
		signupSource: await resolveAgreementSignupSource(fromRequestId),
	});
	if (inserted.error) {
		await rollbackWizardSave({
			agreementIds: inserted.agreementIds,
			classId,
			createdNewClass,
		});
		toast.error(inserted.error);
		return false;
	}

	return finishWizardAgreementSave({
		agreementIds: inserted.agreementIds,
		classId,
		wasActive: cls.class_status === 'active',
		fromRequestId,
		returnTo,
		navigate,
	});
}
