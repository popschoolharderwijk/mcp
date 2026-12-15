import { WizardStep } from '@/components/agreements/WizardStepIndicator';
import type { WizardFormState } from '@/components/agreements/wizard/wizardFormTypes';
import { isWizardPeriodStepValid } from '@/lib/agreements/commitmentHelpers';
import type { WizardLessonTypeInfo, WizardTeacherInfo } from '@/types/lesson-agreements';

type LessonTypeListItem = { id: string; name: string; icon: string; color: string; is_duo_lesson: boolean };

export function buildSelectedLessonType(
	matchedLessonType: LessonTypeListItem | undefined,
	selectedOptionSnapshot: WizardFormState['selectedOptionSnapshot'],
): WizardLessonTypeInfo | undefined {
	if (!matchedLessonType || !selectedOptionSnapshot) return undefined;

	return {
		id: matchedLessonType.id,
		name: matchedLessonType.name,
		icon: matchedLessonType.icon,
		color: matchedLessonType.color,
		duration_minutes: selectedOptionSnapshot.duration_minutes,
		frequency: selectedOptionSnapshot.frequency,
		price_per_lesson: selectedOptionSnapshot.price_per_lesson,
	};
}

export function buildSelectedTeacher(
	teachers: WizardTeacherInfo[],
	teacherUserId: string | null,
): WizardTeacherInfo | undefined {
	return teachers.find((t) => t.id === teacherUserId);
}

export function isDuoLessonType(lessonTypes: LessonTypeListItem[], lessonTypeId: string | null): boolean {
	return Boolean(lessonTypes.find((t) => t.id === lessonTypeId)?.is_duo_lesson);
}

export function canProceedFromStep(
	step: WizardStep,
	form: WizardFormState,
	isDuoLesson: boolean,
	isTeacherOwnStudent: boolean | null | undefined,
	minCommitmentMonths?: number,
): boolean {
	switch (step) {
		case WizardStep.User:
			return Boolean(
				form.studentUserId &&
					form.lessonTypeId &&
					form.selectedOptionSnapshot &&
					(!isDuoLesson || (form.partnerStudentUserId && form.partnerStudentUserId !== form.studentUserId)),
			);
		case WizardStep.Period:
			return isWizardPeriodStepValid(form.startDate, form.endDate, minCommitmentMonths);
		case WizardStep.TeacherSlot:
			return Boolean(form.slot && form.slot.status !== 'occupied' && !isTeacherOwnStudent);
		case WizardStep.Confirm:
			return true;
	}
}
