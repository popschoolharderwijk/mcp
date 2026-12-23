import { type Dispatch, type SetStateAction, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { STEP_ORDER } from '@/components/agreements/WizardStepIndicator';
import { buildAgreementWizardReturn } from '@/components/agreements/wizard/agreementWizardReturn';
import { useAgreementWizardSetup } from '@/components/agreements/wizard/useAgreementWizardSetup';
import type { WizardJoinableClass } from '@/components/agreements/wizard/wizardDataHooks';
import type { WizardFormState, WizardOptionSnapshot } from '@/components/agreements/wizard/wizardFormTypes';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import type { LessonFormOptionSnapshot } from '@/types/lesson-agreements';
import type { User } from '@/types/users';

export function useAgreementWizard() {
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();

	const urlParams = useMemo(
		() => ({
			fromRequestId: searchParams.get('fromRequest'),
			returnTo: searchParams.get('returnTo'),
			prefillStudentUserId: searchParams.get('studentUserId'),
			prefillLessonTypeId: searchParams.get('lessonTypeId'),
			prefillOfferingId: searchParams.get('lessonFormId'),
			prefillOptionId: searchParams.get('optionId'),
			prefillScheduledClassId: searchParams.get('scheduledClassId'),
		}),
		[searchParams],
	);

	const setup = useAgreementWizardSetup(navigate, urlParams);

	return buildAgreementWizardReturn({
		step: setup.step,
		setStep: setup.setStep,
		stepIndex: setup.stepIndex,
		highestStep: setup.highestStep,
		isFirstStep: setup.stepIndex === 0,
		isLastStep: setup.stepIndex === STEP_ORDER.length - 1,
		form: setup.form,
		setForm: setup.setForm,
		lessonTypes: setup.lessonTypes,
		offerings: setup.offerings,
		lessonTypeOptions: setup.lessonTypeOptions,
		joinableClasses: setup.derived.joinableClasses,
		selectedLessonType: setup.derived.selectedLessonType,
		selectedOffering: setup.derived.selectedOffering,
		selectedClass: setup.derived.selectedClass,
		teachers: setup.teachers,
		selectedTeacher: setup.derived.selectedTeacher,
		slotsWithStatus: setup.derived.slotsWithStatus,
		loadingSlots: setup.derived.loadingSlots,
		reloadSlots: setup.derived.reloadSlots,
		effectiveSlot: setup.derived.effectiveSlot,
		rooms: setup.derived.rooms,
		maxParticipants: setup.derived.maxParticipants,
		joinExistingClass: setup.derived.joinExistingClass,
		isTeacherOwnStudent: setup.derived.isTeacherOwnStudent,
		stepCanProceed: setup.derived.stepCanProceed,
		partialConfirmOpen: setup.partialConfirmOpen,
		setPartialConfirmOpen: setup.setPartialConfirmOpen,
		saving: setup.saving,
		startDatePickerRef: setup.startDatePickerRef,
		nextStep: setup.nextStep,
		prevStep: setup.prevStep,
		handleSave: setup.handleSave,
		handleSlotClick: setup.handleSlotClick,
	});
}

export type AgreementWizardState = ReturnType<typeof useAgreementWizard>;

type WizardFormUpdaters = {
	onStudentUserIdChange: (value: string | null) => void;
	onUserChange: (value: User | null) => void;
	onStudentsChange: (students: User[]) => void;
	onLessonTypeChange: (value: string | null) => void;
	onOfferingChange: (value: string | null) => void;
	onOptionSnapshotChange: (snapshot: WizardOptionSnapshot | null, option?: LessonFormOptionSnapshot | null) => void;
	onJoinableClassChange: (scheduledClass: WizardJoinableClass | null, snapshot: WizardOptionSnapshot | null) => void;
	onStartDateChange: (value: string | null) => void;
	onEndDateChange: (value: string | null) => void;
	onTeacherChange: (value: string | null) => void;
	onRoomIdChange: (value: string | null) => void;
};

function classSlotFromJoinable(scheduledClass: WizardJoinableClass): SlotWithStatus {
	return {
		day_of_week: scheduledClass.day_of_week,
		start_time: scheduledClass.start_time,
		end_time: scheduledClass.start_time,
		status: 'free',
		totalOccurrences: 0,
		occupiedOccurrences: 0,
	};
}

function wizardStudentAt(students: User[], index: number): User | null {
	if (index >= students.length) return null;
	return students[index];
}

function wizardStudentUserId(student: User | null): string | null {
	if (!student) return null;
	return student.user_id;
}

function applyWizardStudents(form: WizardFormState, students: User[]): WizardFormState {
	const first = wizardStudentAt(students, 0);
	const second = wizardStudentAt(students, 1);
	return {
		...form,
		students,
		studentUserIds: students.map((student) => student.user_id),
		studentUserId: wizardStudentUserId(first),
		user: first,
		partnerStudentUserId: wizardStudentUserId(second),
	};
}

function wizardOptionId(
	option: LessonFormOptionSnapshot | null | undefined,
	snapshot: WizardOptionSnapshot | null,
): string | null {
	if (option) return option.id;
	if (snapshot) return snapshot.id;
	return null;
}

function applyWizardOptionSnapshot(
	form: WizardFormState,
	snapshot: WizardOptionSnapshot | null,
	option: LessonFormOptionSnapshot | null | undefined,
): WizardFormState {
	return {
		...form,
		selectedOptionSnapshot: snapshot,
		lessonFormOptionId: wizardOptionId(option, snapshot),
		scheduledClassId: null,
	};
}

function applyWizardJoinableClass(
	form: WizardFormState,
	scheduledClass: WizardJoinableClass | null,
	snapshot: WizardOptionSnapshot | null,
): WizardFormState {
	if (!scheduledClass) {
		return {
			...form,
			scheduledClassId: null,
			lessonFormOptionId: null,
			selectedOptionSnapshot: snapshot,
			teacherUserId: null,
			slot: null,
			roomId: null,
		};
	}
	return {
		...form,
		scheduledClassId: scheduledClass.id,
		lessonFormOptionId: scheduledClass.lesson_form_option_id,
		selectedOptionSnapshot: snapshot,
		teacherUserId: scheduledClass.teacher_user_id,
		slot: classSlotFromJoinable(scheduledClass),
		roomId: null,
	};
}

export function createWizardFormUpdaters(setForm: Dispatch<SetStateAction<WizardFormState>>): WizardFormUpdaters {
	return {
		onStudentUserIdChange: (value) =>
			setForm((f) => ({
				...f,
				studentUserId: value,
				studentUserIds: value
					? [value, ...f.studentUserIds.filter((id) => id !== value && id !== f.studentUserId)]
					: [],
				partnerStudentUserId: null,
			})),
		onUserChange: (value) =>
			setForm((f) => ({
				...f,
				user: value,
				students: value ? [value, ...f.students.filter((student) => student.user_id !== value.user_id)] : [],
			})),
		onStudentsChange: (students) => setForm((f) => applyWizardStudents(f, students)),
		onLessonTypeChange: (value) =>
			setForm((f) => ({
				...f,
				lessonTypeId: value,
				lessonFormId: null,
				lessonFormOptionId: null,
				scheduledClassId: null,
				selectedOptionSnapshot: null,
				teacherUserId: null,
				slot: null,
				roomId: null,
				partnerStudentUserId: null,
			})),
		onOfferingChange: (value) =>
			setForm((f) => ({
				...f,
				lessonFormId: value,
				lessonFormOptionId: null,
				scheduledClassId: null,
				selectedOptionSnapshot: null,
				teacherUserId: null,
				slot: null,
				roomId: null,
			})),
		onOptionSnapshotChange: (snapshot, option) => setForm((f) => applyWizardOptionSnapshot(f, snapshot, option)),
		onJoinableClassChange: (scheduledClass, snapshot) =>
			setForm((f) => applyWizardJoinableClass(f, scheduledClass, snapshot)),
		onStartDateChange: (value) => setForm((f) => ({ ...f, startDate: value ?? '' })),
		onEndDateChange: (value) => setForm((f) => ({ ...f, endDate: value ?? '' })),
		onTeacherChange: (value) => setForm((f) => ({ ...f, teacherUserId: value, slot: null, roomId: null })),
		onRoomIdChange: (value) => setForm((f) => ({ ...f, roomId: value })),
	};
}
