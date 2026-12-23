import type { SlotWithStatus } from '@/lib/agreementSlots';
import type { LessonFrequency } from '@/types/lesson-agreements';
import type { User } from '@/types/users';

export type WizardOptionSnapshot = {
	id: string;
	lesson_form_id: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	price_youth_cents: number;
	price_adult_cents: number;
};

export type WizardFormState = {
	studentUserId: string | null;
	user: User | null;
	studentUserIds: string[];
	students: User[];
	lessonTypeId: string | null;
	lessonFormId: string | null;
	lessonFormOptionId: string | null;
	scheduledClassId: string | null;
	selectedOptionSnapshot: WizardOptionSnapshot | null;
	startDate: string;
	endDate: string;
	teacherUserId: string | null;
	slot: SlotWithStatus | null;
	roomId: string | null;
	partnerStudentUserId: string | null;
};

export function createInitialWizardForm(defaultStartDate: string, defaultEndDate: string): WizardFormState {
	return {
		studentUserId: null,
		user: null,
		studentUserIds: [],
		students: [],
		lessonTypeId: null,
		lessonFormId: null,
		lessonFormOptionId: null,
		scheduledClassId: null,
		selectedOptionSnapshot: null,
		startDate: defaultStartDate,
		endDate: defaultEndDate,
		teacherUserId: null,
		slot: null,
		roomId: null,
		partnerStudentUserId: null,
	};
}

export function wizardSeatedStudentIds(form: Pick<WizardFormState, 'studentUserId' | 'studentUserIds'>): string[] {
	if (form.studentUserIds.length > 0) return form.studentUserIds;
	return form.studentUserId ? [form.studentUserId] : [];
}
