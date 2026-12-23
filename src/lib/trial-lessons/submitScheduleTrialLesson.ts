import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { FreeSlotForTeacher } from '@/lib/agreementSlots';
import {
	buildScheduleTrialLessonPayload,
	resolveScheduleTrialLessonInvokeFailure,
} from '@/lib/trial-lessons/scheduleTrialLessonHelpers';

interface SubmitScheduleTrialLessonInput {
	signupRequestId?: string;
	lessonTypeId?: string;
	lessonFormOptionId?: string | null;
	selected: FreeSlotForTeacher;
	duration: number;
	notes: string;
	studentEmail: string;
	studentFirstName: string;
	studentLastName: string;
	studentDateOfBirth: string | null;
	hasSignupRequest: boolean;
	onSuccess: () => void;
	onSlotUnavailable?: () => void;
}

async function submitScheduleTrialLesson(input: SubmitScheduleTrialLessonInput): Promise<void> {
	const payload = buildScheduleTrialLessonPayload({
		signupRequestId: input.signupRequestId,
		lessonTypeId: input.lessonTypeId,
		lessonFormOptionId: input.lessonFormOptionId,
		teacherUserId: input.selected.teacher_user_id,
		scheduledDate: input.selected.date,
		scheduledStartTime: input.selected.start_time,
		durationMinutes: input.duration,
		notes: input.notes,
		studentEmail: input.studentEmail,
		studentFirstName: input.studentFirstName,
		studentLastName: input.studentLastName,
		studentDateOfBirth: input.studentDateOfBirth,
		hasSignupRequest: input.hasSignupRequest,
	});
	const { data, error } = await supabase.functions.invoke('schedule-trial-lesson', { body: payload });
	const responseData = data as { error?: string; code?: string } | null;
	if (error || responseData?.error) {
		const failure = await resolveScheduleTrialLessonInvokeFailure(responseData, error);
		toast.error(failure.message);
		if (failure.slotUnavailable) input.onSlotUnavailable?.();
		return;
	}
	toast.success('Proefles ingepland');
	input.onSuccess();
}

export function createScheduleTrialLessonSubmitHandler(
	getInput: () => Omit<SubmitScheduleTrialLessonInput, 'selected' | 'onSuccess' | 'onSlotUnavailable'> & {
		onSuccess: () => void;
		onSlotUnavailable?: () => void;
	},
	getSelected: () => FreeSlotForTeacher | null,
	setSubmitting: (value: boolean) => void,
) {
	return async (e: FormEvent) => {
		e.preventDefault();
		const input = getInput();
		if (!input.hasSignupRequest && !input.studentEmail) {
			toast.error('Selecteer een leerling');
			return;
		}
		if (!input.hasSignupRequest && !input.lessonTypeId) {
			toast.error('Selecteer een lestype');
			return;
		}
		const selected = getSelected();
		if (!selected) {
			toast.error('Selecteer een tijdslot');
			return;
		}
		setSubmitting(true);
		await submitScheduleTrialLesson({ ...input, selected });
		setSubmitting(false);
	};
}
