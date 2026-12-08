import { toast } from 'sonner';
import type { OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { supabase } from '@/integrations/supabase/client';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import {
	type AgreementPeriodDraft,
	buildAgreementLessonOptionUpdatePayload,
	buildAgreementTeacherSlotUpdatePayload,
} from '@/lib/agreements/agreementDetailEditHelpers';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';

function resolveAgreementUpdateErrorMessage(message: string): string {
	return message.includes('unique') ? 'Deze combinatie bestaat al' : 'Fout bij opslaan';
}

export async function updateAgreementLessonOption(agreementId: string, snapshot: OptionSnapshot): Promise<boolean> {
	const { error } = await supabase
		.from('lesson_agreements')
		.update(buildAgreementLessonOptionUpdatePayload(snapshot))
		.eq('id', agreementId);

	if (error) {
		toast.error(resolveAgreementUpdateErrorMessage(error.message));
		return false;
	}

	toast.success('Lesoptie bijgewerkt');
	return true;
}

export async function updateAgreementTeacherSlot(
	agreementId: string,
	input: { teacherUserId: string; slot: SlotWithStatus },
): Promise<boolean> {
	const { error } = await supabase
		.from('lesson_agreements')
		.update(buildAgreementTeacherSlotUpdatePayload(input))
		.eq('id', agreementId);

	if (error) {
		toast.error(resolveAgreementUpdateErrorMessage(error.message));
		return false;
	}

	toast.success('Docent en tijdslot bijgewerkt');
	return true;
}

export async function updateAgreementPeriod(agreementId: string, draft: AgreementPeriodDraft): Promise<boolean> {
	const { data, error } = await supabase.functions.invoke('update-agreement-period', {
		body: {
			lesson_agreement_id: agreementId,
			start_date: draft.startDate,
			end_date: draft.endDate,
		},
	});

	const dataError = (data as { error?: unknown } | null)?.error;
	if (typeof dataError === 'string') {
		toast.error(dataError);
		return false;
	}
	if (error) {
		toast.error(await getInvokeErrorMessage(error, { fallback: 'Fout bij opslaan periode' }));
		return false;
	}

	toast.success('Periode bijgewerkt');
	return true;
}
