import { WizardStep } from '@/components/agreements/WizardStepIndicator';
import type { WizardLessonForm } from '@/components/agreements/wizard/wizardDataHooks';
import { type WizardFormState, wizardSeatedStudentIds } from '@/components/agreements/wizard/wizardFormTypes';
import { isWizardPeriodStepValid } from '@/lib/agreements/commitmentHelpers';
import type { LessonTypeDisplayFields, WizardLessonTypeInfo, WizardTeacherInfo } from '@/types/lesson-agreements';

export function buildSelectedLessonType(
	matchedLessonType: LessonTypeDisplayFields | undefined,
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
		price_youth_cents: selectedOptionSnapshot.price_youth_cents,
		price_adult_cents: selectedOptionSnapshot.price_adult_cents,
	};
}

export function buildSelectedTeacher(
	teachers: WizardTeacherInfo[],
	teacherUserId: string | null,
): WizardTeacherInfo | undefined {
	return teachers.find((t) => t.id === teacherUserId);
}

export function lessonFormMaxParticipants(offering: WizardLessonForm | undefined): number {
	return offering?.max_participants ?? 1;
}

export function shouldJoinExistingClass(
	offering: WizardLessonForm | undefined,
	joinableClassCount: number,
	scheduledClassId: string | null,
): boolean {
	if (scheduledClassId) return true;
	return offering?.signup_policy === 'join_class' && joinableClassCount > 0;
}

function seatedStudentCountIsValid(form: WizardFormState, maxParticipants: number): boolean {
	const ids = wizardSeatedStudentIds(form);
	if (ids.length < 1) return false;
	if (new Set(ids).size !== ids.length) return false;
	if (maxParticipants <= 1) return ids.length === 1;
	return ids.length <= maxParticipants;
}

export function canProceedFromStep(
	step: WizardStep,
	form: WizardFormState,
	maxParticipants: number,
	joinExistingClass: boolean,
	isTeacherOwnStudent: boolean | null | undefined,
	minCommitmentMonths?: number,
): boolean {
	switch (step) {
		case WizardStep.User:
			return Boolean(
				seatedStudentCountIsValid(form, maxParticipants) &&
					form.lessonTypeId &&
					form.lessonFormId &&
					(joinExistingClass
						? form.scheduledClassId
						: form.selectedOptionSnapshot && form.lessonFormOptionId),
			);
		case WizardStep.Period:
			return isWizardPeriodStepValid(form.startDate, form.endDate, minCommitmentMonths);
		case WizardStep.TeacherSlot:
			if (joinExistingClass) return Boolean(form.scheduledClassId);
			return Boolean(form.slot && form.slot.status !== 'occupied' && !isTeacherOwnStudent);
		case WizardStep.Confirm:
			return true;
	}
}
