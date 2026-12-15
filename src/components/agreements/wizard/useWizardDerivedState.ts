import { useMemo } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import type { WizardStep } from '@/components/agreements/WizardStepIndicator';
import { useWizardTeacherSlots } from '@/components/agreements/wizard/wizardDataHooks';
import { wizardDefaultEndDate } from '@/components/agreements/wizard/wizardDateDefaults';
import {
	buildSelectedLessonType,
	buildSelectedTeacher,
	canProceedFromStep,
	isDuoLessonType,
} from '@/components/agreements/wizard/wizardDerivedState';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import type { WizardTeacherInfo } from '@/types/lesson-agreements';

type WizardLessonTypeListItem = { id: string; name: string; icon: string; color: string; is_duo_lesson: boolean };

interface UseWizardDerivedStateInput {
	step: WizardStep;
	form: WizardFormState;
	lessonTypes: WizardLessonTypeListItem[];
	teachers: WizardTeacherInfo[];
}

export function useWizardDerivedState({ step, form, lessonTypes, teachers }: UseWizardDerivedStateInput) {
	const { settings } = useAppSettingsContext();
	const matchedLessonType = lessonTypes.find((lt) => lt.id === form.lessonTypeId);
	const selectedLessonType = useMemo(
		() => buildSelectedLessonType(matchedLessonType, form.selectedOptionSnapshot),
		[matchedLessonType, form.selectedOptionSnapshot],
	);

	const {
		slots: slotsWithStatus,
		loading: loadingSlots,
		reloadSlots,
	} = useWizardTeacherSlots(
		step,
		form.teacherUserId,
		form.lessonTypeId,
		form.startDate,
		form.endDate.trim() ? form.endDate : wizardDefaultEndDate(settings.school_year),
		null,
		selectedLessonType,
	);

	const selectedTeacher = useMemo(
		() => buildSelectedTeacher(teachers, form.teacherUserId),
		[teachers, form.teacherUserId],
	);

	const isTeacherOwnStudent =
		selectedTeacher && form.studentUserId ? selectedTeacher.userId === form.studentUserId : false;
	const isDuoLesson = isDuoLessonType(lessonTypes, form.lessonTypeId);
	const stepCanProceed = canProceedFromStep(
		step,
		form,
		isDuoLesson,
		isTeacherOwnStudent,
		settings.agreements.min_commitment_months,
	);

	return {
		selectedLessonType,
		slotsWithStatus,
		loadingSlots,
		reloadSlots,
		selectedTeacher,
		effectiveSlot: form.slot,
		isTeacherOwnStudent,
		isDuoLesson,
		stepCanProceed,
	};
}
