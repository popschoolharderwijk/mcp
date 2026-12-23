import type { useScheduleTrialLessonFormState } from '@/hooks/useScheduleTrialLessonFormState';
import type { useTrialLessonSlotMaps } from '@/hooks/useTrialLessonSlotMaps';
import {
	groupFreeSlotsByDate,
	type ScheduleTrialLessonSignupRequestPrefill,
} from '@/lib/trial-lessons/scheduleTrialLessonHelpers';
import { createScheduleTrialLessonSubmitHandler } from '@/lib/trial-lessons/submitScheduleTrialLesson';

/** Keep signup lesson form option id only while the planner still has that lesson type selected. */
export function resolveTrialDialogLessonFormOptionId(
	signupRequest: { lesson_type_id: string; lesson_form_option_id: string | null } | null | undefined,
	formLessonTypeId: string | null,
): string | null {
	if (!signupRequest || !formLessonTypeId) return null;
	if (formLessonTypeId !== signupRequest.lesson_type_id) return null;
	return signupRequest.lesson_form_option_id;
}

export function resolveScheduleTrialDialogLessonTypeId(
	formLessonTypeId: string | null,
	signupRequest?: { lesson_type_id: string } | null,
): string | null {
	return formLessonTypeId ?? signupRequest?.lesson_type_id ?? null;
}

interface BuildScheduleTrialLessonDialogViewParams {
	signupRequest?: ScheduleTrialLessonSignupRequestPrefill | null;
	onOpenChange: (open: boolean) => void;
	onScheduled?: () => void;
	form: ReturnType<typeof useScheduleTrialLessonFormState>;
	slotMaps: ReturnType<typeof useTrialLessonSlotMaps>;
}

export function buildScheduleTrialLessonDialogView(params: BuildScheduleTrialLessonDialogViewParams) {
	const slotsGroupedByDate = groupFreeSlotsByDate(
		params.form.fromDate,
		params.form.toDate,
		params.form.duration,
		params.slotMaps.availabilityByTeacher,
		params.slotMaps.agreementsByTeacher,
		params.slotMaps.trialsByTeacher,
		params.slotMaps.agendaEventsByTeacher,
	);

	const handleSubmit = createScheduleTrialLessonSubmitHandler(
		() => {
			const lessonTypeId = params.form.lessonTypeId ?? params.signupRequest?.lesson_type_id ?? null;
			return {
				signupRequestId: params.signupRequest?.id,
				lessonTypeId: lessonTypeId ?? undefined,
				lessonFormOptionId: resolveTrialDialogLessonFormOptionId(params.signupRequest, lessonTypeId),
				duration: params.form.duration,
				notes: params.form.notes,
				studentEmail: params.form.studentEmail,
				studentFirstName: params.form.studentFirstName,
				studentLastName: params.form.studentLastName,
				studentDateOfBirth: params.form.studentDateOfBirth,
				hasSignupRequest: Boolean(params.signupRequest),
				onSuccess: () => {
					params.onOpenChange(false);
					params.onScheduled?.();
				},
				onSlotUnavailable: params.slotMaps.reloadSlots,
			};
		},
		() => params.form.selected,
		params.form.setSubmitting,
	);

	return {
		...params.form,
		teachers: params.slotMaps.teachers,
		loading: params.slotMaps.loading,
		slotsGroupedByDate,
		handleSubmit,
	};
}
