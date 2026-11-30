import type { useScheduleTrialLessonFormState } from '@/hooks/useScheduleTrialLessonFormState';
import type { useTrialLessonSlotMaps } from '@/hooks/useTrialLessonSlotMaps';
import type { ScheduleTrialLessonSignupRequestPrefill } from '@/lib/trial-lessons/scheduleTrialLessonHelpers';
import { createScheduleTrialLessonSubmitHandler } from '@/lib/trial-lessons/submitScheduleTrialLesson';

/** Keep signup option id only while the planner still has that lesson type selected. */
export function resolveTrialDialogLessonTypeOptionId(
	signupRequest: { lesson_type_id: string; lesson_type_option_id: string | null } | null | undefined,
	formLessonTypeId: string | null,
): string | null {
	if (!signupRequest || !formLessonTypeId) return null;
	if (formLessonTypeId !== signupRequest.lesson_type_id) return null;
	return signupRequest.lesson_type_option_id;
}

interface BuildScheduleTrialLessonDialogViewParams {
	open: boolean;
	signupRequest?: ScheduleTrialLessonSignupRequestPrefill | null;
	onOpenChange: (open: boolean) => void;
	onScheduled?: () => void;
	form: ReturnType<typeof useScheduleTrialLessonFormState>;
	slotMaps: ReturnType<typeof useTrialLessonSlotMaps>;
	slotsGroupedByDate: ReturnType<
		typeof import('@/lib/trial-lessons/scheduleTrialLessonHelpers').groupFreeSlotsByDate
	>;
}

export function buildScheduleTrialLessonDialogView(params: BuildScheduleTrialLessonDialogViewParams) {
	const handleSubmit = createScheduleTrialLessonSubmitHandler(
		() => {
			const lessonTypeId = params.form.lessonTypeId ?? params.signupRequest?.lesson_type_id ?? null;
			return {
				signupRequestId: params.signupRequest?.id,
				lessonTypeId: lessonTypeId ?? undefined,
				lessonTypeOptionId: resolveTrialDialogLessonTypeOptionId(params.signupRequest, lessonTypeId),
				duration: params.form.duration,
				notes: params.form.notes,
				studentEmail: params.form.studentEmail,
				studentFirstName: params.form.studentFirstName,
				studentLastName: params.form.studentLastName,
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
		slotsGroupedByDate: params.slotsGroupedByDate,
		handleSubmit,
	};
}
