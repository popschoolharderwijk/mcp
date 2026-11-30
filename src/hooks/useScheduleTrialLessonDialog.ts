import { useCallback } from 'react';
import { useActiveLessonTypes } from '@/hooks/useActiveLessonTypes';
import { useScheduleTrialLessonFormState } from '@/hooks/useScheduleTrialLessonFormState';
import { createTrialLessonClearSelectedHandler, useTrialLessonSlotMaps } from '@/hooks/useTrialLessonSlotMaps';
import {
	buildScheduleTrialLessonDialogView,
	resolveScheduleTrialDialogLessonTypeId,
} from '@/lib/trial-lessons/scheduleTrialLessonDialogHelpers';
import type { ScheduleTrialLessonSignupRequestPrefill } from '@/lib/trial-lessons/scheduleTrialLessonHelpers';

interface UseScheduleTrialLessonDialogParams {
	open: boolean;
	signupRequest?: ScheduleTrialLessonSignupRequestPrefill | null;
	onOpenChange: (open: boolean) => void;
	onScheduled?: () => void;
}

export function useScheduleTrialLessonDialog(params: UseScheduleTrialLessonDialogParams) {
	const form = useScheduleTrialLessonFormState(params.open, params.signupRequest);
	const clearSelected = useCallback(createTrialLessonClearSelectedHandler(form.setSelected), []);
	const { lessonTypes } = useActiveLessonTypes(params.open);
	const lessonTypeId = resolveScheduleTrialDialogLessonTypeId(form.lessonTypeId, params.signupRequest);
	const slotMaps = useTrialLessonSlotMaps(
		params.open && lessonTypeId !== null,
		lessonTypeId,
		form.fromDate,
		form.toDate,
		clearSelected,
	);

	return {
		...buildScheduleTrialLessonDialogView({
			signupRequest: params.signupRequest,
			onOpenChange: params.onOpenChange,
			onScheduled: params.onScheduled,
			form,
			slotMaps,
		}),
		lessonTypes,
	};
}
