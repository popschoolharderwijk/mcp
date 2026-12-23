import { applyGroupMemberSync } from '@/components/lesson-groups/wizard/lessonGroupMemberSyncHelpers';
import {
	activateClassWhenMinReached,
	normalizeLessonGroupStartTime,
	persistScheduledClassRecord,
} from '@/components/lesson-groups/wizard/lessonGroupSaveHelpers';
import type { LessonGroupFormState } from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import { supabase } from '@/integrations/supabase/client';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import { loadOpenClassSeatRanges } from '@/lib/agreements/createScheduledClass';
import { classRoomSaveErrorForLessonForm } from '@/lib/classes/classRoomLoad';
import { sendAgreementCreatedMails } from '@/lib/email/sendAgreementCreatedMails';

interface SaveLessonGroupParams {
	form: LessonGroupFormState;
	slot: SlotWithStatus;
	isEditMode: boolean;
	groupId: string | undefined;
}

export async function saveLessonGroup(params: SaveLessonGroupParams): Promise<string> {
	const { form, slot, isEditMode, groupId } = params;
	if (!form.lessonTypeId || !form.teacherUserId || !form.lessonFormId || !form.lessonFormOptionId) {
		throw new Error('Missing required class fields');
	}

	const startTime = normalizeLessonGroupStartTime(slot.start_time);
	const roomError = await classRoomSaveErrorForLessonForm({
		lessonFormId: form.lessonFormId,
		roomId: form.roomId,
		dayOfWeek: slot.day_of_week,
		startTime,
		durationMinutes: form.durationMinutes,
		startDate: form.startDate,
		endDate: form.endDate || null,
		excludeClassId: groupId ?? null,
	});
	if (roomError) throw new Error(roomError);

	const { data: existingClass } = groupId
		? await supabase.from('scheduled_classes').select('class_status').eq('id', groupId).maybeSingle()
		: { data: null };
	const wasActive = existingClass?.class_status === 'active';
	const previousSeatIds = new Set(groupId ? (await loadOpenClassSeatRanges(groupId)).map((row) => row.id) : []);

	const savedClassId = await persistScheduledClassRecord(supabase, isEditMode, groupId, form, slot, startTime);

	await applyGroupMemberSync(supabase, savedClassId, form.memberIds, {
		startDate: form.startDate,
		endDate: form.endDate || null,
		lessonTypeId: form.lessonTypeId,
		lessonFormOptionId: form.lessonFormOptionId,
	});
	const classActive = await activateClassWhenMinReached(supabase, savedClassId);
	if (classActive) {
		const seated = await loadOpenClassSeatRanges(savedClassId);
		const mailIds = wasActive
			? seated.filter((row) => !previousSeatIds.has(row.id)).map((row) => row.id)
			: seated.map((row) => row.id);
		for (const agreementId of mailIds) {
			await sendAgreementCreatedMails(agreementId);
		}
	}

	return savedClassId;
}
