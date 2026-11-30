import { useCallback, useMemo } from 'react';
import { useActiveLessonTypes } from '@/hooks/useActiveLessonTypes';
import {
	type ScheduleTrialLessonSignupRequestPrefill,
	useScheduleTrialLessonFormState,
} from '@/hooks/useScheduleTrialLessonFormState';
import { createTrialLessonClearSelectedHandler, useTrialLessonSlotMaps } from '@/hooks/useTrialLessonSlotMaps';
import {
	buildScheduleTrialLessonDialogView,
	resolveTrialDialogLessonTypeId,
} from '@/lib/trial-lessons/scheduleTrialLessonDialogHelpers';
import { groupFreeSlotsByDate } from '@/lib/trial-lessons/scheduleTrialLessonHelpers';

interface UseScheduleTrialLessonDialogParams {
	open: boolean;
	signupRequest?: ScheduleTrialLessonSignupRequestPrefill | null;
	onOpenChange: (open: boolean) => void;
	onScheduled?: () => void;
}

export function useScheduleTrialLessonDialog(params: UseScheduleTrialLessonDialogParams) {
	const form = useScheduleTrialLessonFormState(params.open, params.signupRequest);
	const clearSelected = useCallback(createTrialLessonClearSelectedHandler(form.setSelected), []);
	const { lessonTypes } = useActiveLessonTypes(params.open && !params.signupRequest);
	const lessonTypeId = resolveTrialDialogLessonTypeId(params.signupRequest, form.lessonTypeId);
	const slotMaps = useTrialLessonSlotMaps(
		params.open && lessonTypeId !== null,
		lessonTypeId,
		form.fromDate,
		form.toDate,
		clearSelected,
	);

	const slotsGroupedByDate = useMemo(
		() =>
			groupFreeSlotsByDate(
				form.fromDate,
				form.toDate,
				form.duration,
				slotMaps.availabilityByTeacher,
				slotMaps.agreementsByTeacher,
				slotMaps.trialsByTeacher,
				slotMaps.agendaEventsByTeacher,
			),
		[
			form.fromDate,
			form.toDate,
			form.duration,
			slotMaps.availabilityByTeacher,
			slotMaps.agreementsByTeacher,
			slotMaps.trialsByTeacher,
			slotMaps.agendaEventsByTeacher,
		],
	);

	const view = buildScheduleTrialLessonDialogView({
		open: params.open,
		signupRequest: params.signupRequest,
		onOpenChange: params.onOpenChange,
		onScheduled: params.onScheduled,
		form,
		slotMaps,
		slotsGroupedByDate,
	});

	return {
		...view,
		lessonTypes,
	};
}
