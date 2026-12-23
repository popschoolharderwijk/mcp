import { useMemo } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import type { WizardStep } from '@/components/agreements/WizardStepIndicator';
import {
	useWizardClassRooms,
	useWizardJoinableClasses,
	useWizardTeacherSlots,
	type WizardLessonForm,
} from '@/components/agreements/wizard/wizardDataHooks';
import { wizardDefaultEndDate } from '@/components/agreements/wizard/wizardDateDefaults';
import {
	buildSelectedLessonType,
	buildSelectedTeacher,
	canProceedFromStep,
	lessonFormMaxParticipants,
	shouldJoinExistingClass,
} from '@/components/agreements/wizard/wizardDerivedState';
import { type WizardFormState, wizardSeatedStudentIds } from '@/components/agreements/wizard/wizardFormTypes';
import type { SchoolYearSetting } from '@/lib/settings/appSettingsTypes';
import { dateOfBirthMatchesAudience } from '@/lib/signup/audienceAgeHelpers';
import type { LessonTypeDisplayFields, WizardTeacherInfo } from '@/types/lesson-agreements';

function offeringSignupPolicy(offering: WizardLessonForm | undefined): WizardLessonForm['signup_policy'] | null {
	if (!offering) return null;
	return offering.signup_policy;
}

function wizardSlotsEndDate(endDate: string, schoolYear: SchoolYearSetting): string {
	if (endDate.trim()) return endDate;
	return wizardDefaultEndDate(schoolYear);
}

function wizardAudienceAges(
	selectedClass: { min_age: number | null; max_age: number | null } | undefined,
	selectedOffering: WizardLessonForm | undefined,
): { minAge: number | null; maxAge: number | null } {
	if (selectedClass) return { minAge: selectedClass.min_age, maxAge: selectedClass.max_age };
	if (selectedOffering) return { minAge: selectedOffering.min_age, maxAge: selectedOffering.max_age };
	return { minAge: null, maxAge: null };
}

function wizardStudentsFitAudience(
	students: WizardFormState['students'],
	audience: { minAge: number | null; maxAge: number | null },
	startDate: string,
): boolean {
	return students.every((student) => studentFitsAudience(student.date_of_birth, audience, startDate));
}

function studentFitsAudience(
	dateOfBirth: string | null | undefined,
	audience: { minAge: number | null; maxAge: number | null },
	startDate: string,
): boolean {
	if (!dateOfBirth) return true;
	return dateOfBirthMatchesAudience(dateOfBirth, audience.minAge, audience.maxAge, startDate);
}

interface UseWizardDerivedStateInput {
	step: WizardStep;
	form: WizardFormState;
	lessonTypes: LessonTypeDisplayFields[];
	offerings: WizardLessonForm[];
	teachers: WizardTeacherInfo[];
}

export function useWizardDerivedState({ step, form, lessonTypes, offerings, teachers }: UseWizardDerivedStateInput) {
	const { settings } = useAppSettingsContext();
	const matchedLessonType = lessonTypes.find((lt) => lt.id === form.lessonTypeId);
	const selectedOffering = offerings.find((offering) => offering.id === form.lessonFormId);
	const joinableClasses = useWizardJoinableClasses(form.lessonFormId, offeringSignupPolicy(selectedOffering));
	const rooms = useWizardClassRooms();
	const selectedLessonType = useMemo(
		() => buildSelectedLessonType(matchedLessonType, form.selectedOptionSnapshot),
		[matchedLessonType, form.selectedOptionSnapshot],
	);
	const selectedClass = joinableClasses.find((row) => row.id === form.scheduledClassId);
	const maxParticipants = lessonFormMaxParticipants(selectedOffering);
	const joinExistingClass = shouldJoinExistingClass(selectedOffering, joinableClasses.length, form.scheduledClassId);

	const {
		slots: slotsWithStatus,
		loading: loadingSlots,
		reloadSlots,
	} = useWizardTeacherSlots(
		step,
		form.teacherUserId,
		form.lessonTypeId,
		form.startDate,
		wizardSlotsEndDate(form.endDate, settings.school_year),
		null,
		selectedLessonType,
		form.scheduledClassId,
	);

	const selectedTeacher = useMemo(
		() => buildSelectedTeacher(teachers, form.teacherUserId),
		[teachers, form.teacherUserId],
	);

	const seatedIds = wizardSeatedStudentIds(form);
	const isTeacherOwnStudent = Boolean(selectedTeacher && seatedIds.includes(selectedTeacher.userId));
	const audience = wizardAudienceAges(selectedClass, selectedOffering);
	const studentsFitAudience = wizardStudentsFitAudience(form.students, audience, form.startDate);
	const stepCanProceed =
		studentsFitAudience &&
		canProceedFromStep(
			step,
			form,
			maxParticipants,
			joinExistingClass,
			isTeacherOwnStudent,
			settings.agreements.min_commitment_months,
		);

	return {
		selectedLessonType,
		selectedOffering,
		selectedClass,
		joinableClasses,
		maxParticipants,
		joinExistingClass,
		slotsWithStatus,
		loadingSlots,
		reloadSlots,
		selectedTeacher,
		effectiveSlot: form.slot,
		rooms,
		isTeacherOwnStudent,
		stepCanProceed,
	};
}
