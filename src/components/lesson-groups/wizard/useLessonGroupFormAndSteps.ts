import { useEffect, useMemo, useState } from 'react';
import type { useLessonGroupEditLoad } from '@/components/lesson-groups/wizard/lessonGroupDataHooks';
import {
	canProceedFromLessonGroupStep,
	teacherStepCanProceed,
} from '@/components/lesson-groups/wizard/lessonGroupDerivedState';
import { createLessonGroupFormUpdaters } from '@/components/lesson-groups/wizard/lessonGroupFormUpdaters';
import {
	lessonGroupDefaultEndDate,
	lessonGroupDefaultStartDate,
} from '@/components/lesson-groups/wizard/lessonGroupWizardDateDefaults';
import {
	type LessonGroupFormState,
	LG_STEP_ORDER,
	LGStep,
	type OfferingOpt,
} from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';

function createInitialForm(defaultStart: string, defaultEnd: string): LessonGroupFormState {
	return {
		lessonTypeId: null,
		offeringId: null,
		offeringOptionId: null,
		durationMinutes: 60,
		frequency: 'weekly',
		priceYouthCents: 0,
		priceAdultCents: 0,
		startDate: defaultStart,
		endDate: defaultEnd,
		teacherUserId: null,
		slot: null,
		roomId: null,
		memberIds: [],
	};
}

export function useLessonGroupForm(initial: ReturnType<typeof useLessonGroupEditLoad>['initial']) {
	const defaultStartDate = lessonGroupDefaultStartDate();
	const defaultEndDate = lessonGroupDefaultEndDate();
	const [form, setForm] = useState<LessonGroupFormState>(() => createInitialForm(defaultStartDate, defaultEndDate));

	useEffect(() => {
		if (!initial) return;
		setForm((f) => ({
			...f,
			lessonTypeId: initial.lessonTypeId,
			offeringId: initial.offeringId,
			offeringOptionId: initial.offeringOptionId,
			durationMinutes: initial.durationMinutes,
			frequency: initial.frequency,
			priceYouthCents: initial.priceYouthCents,
			priceAdultCents: initial.priceAdultCents,
			startDate: initial.startDate,
			endDate: initial.endDate,
			teacherUserId: initial.teacherUserId,
			slot: initial.slot,
			roomId: initial.roomId,
			memberIds: initial.memberIds,
		}));
	}, [initial]);

	const formUpdaters = useMemo(() => createLessonGroupFormUpdaters(setForm), []);

	return { form, setForm, formUpdaters };
}

function lessonGroupStepMaxParticipants(offering: OfferingOpt | undefined): number {
	if (!offering) return 1;
	return offering.max_participants;
}

function lessonGroupStepEmptyPolicy(offering: OfferingOpt | undefined): OfferingOpt['empty_class_policy'] | null {
	if (!offering) return null;
	return offering.empty_class_policy;
}

function nextLessonGroupStepIndex(isLast: boolean, stepIndex: number): number | null {
	if (isLast) return null;
	return stepIndex + 1;
}

export function useLessonGroupWizardSteps(
	form: LessonGroupFormState,
	initialLoaded: boolean,
	selectedOffering: OfferingOpt | undefined,
	isEditMode: boolean,
) {
	const [step, setStep] = useState<LGStep>(LGStep.Basics);
	const [highestStep, setHighestStep] = useState(0);

	useEffect(() => {
		if (!initialLoaded) return;
		setHighestStep(LG_STEP_ORDER.length - 1);
		setStep(LGStep.Confirm);
	}, [initialLoaded]);

	const stepIndex = LG_STEP_ORDER.indexOf(step);
	const isFirst = stepIndex === 0;
	const isLast = stepIndex === LG_STEP_ORDER.length - 1;

	const stepCanProceed = canProceedFromLessonGroupStep({
		step,
		lessonTypeId: form.lessonTypeId,
		offeringId: form.offeringId,
		offeringOptionId: form.offeringOptionId,
		durationMinutes: form.durationMinutes,
		startDate: form.startDate,
		endDate: form.endDate,
		teacherUserId: form.teacherUserId,
		slot: form.slot,
		memberIds: form.memberIds,
		maxParticipants: lessonGroupStepMaxParticipants(selectedOffering),
		emptyClassPolicy: lessonGroupStepEmptyPolicy(selectedOffering),
		isEditMode,
	});

	const teacherStepReady = teacherStepCanProceed(form.teacherUserId, form.slot);

	const goNext = () => {
		const next = nextLessonGroupStepIndex(isLast, stepIndex);
		if (next == null) return;
		setStep(LG_STEP_ORDER[next]);
		if (next > highestStep) setHighestStep(next);
	};

	const goPrev = () => {
		if (!isFirst) setStep(LG_STEP_ORDER[stepIndex - 1]);
	};

	return {
		step,
		setStep,
		stepIndex,
		highestStep,
		isFirst,
		isLast,
		stepCanProceed,
		teacherStepReady,
		goNext,
		goPrev,
	};
}
