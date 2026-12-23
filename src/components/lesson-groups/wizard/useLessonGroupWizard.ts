import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
	useLessonFormOptions,
	useLessonGroupClassRooms,
	useLessonGroupEditLoad,
	useLessonGroupTeacherSlots,
	useLessonGroupTeachers,
	useLessonGroupTypes,
	useOfferings,
} from '@/components/lesson-groups/wizard/lessonGroupDataHooks';
import {
	handleLessonGroupSlotClick,
	runLessonGroupWizardSave,
} from '@/components/lesson-groups/wizard/lessonGroupWizardActions';
import { lessonGroupDefaultEndDate } from '@/components/lesson-groups/wizard/lessonGroupWizardDateDefaults';
import type {
	LessonFormOptionSnapshot,
	LessonTypeOpt,
	TeacherOpt,
} from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import {
	useLessonGroupForm,
	useLessonGroupWizardSteps,
} from '@/components/lesson-groups/wizard/useLessonGroupFormAndSteps';
import { useAuth } from '@/hooks/useAuth';

function isLessonGroupWizardEditMode(id: string | undefined): boolean {
	return id !== undefined && id !== 'new';
}

function canEditLessonGroupWizard(isAdmin: boolean, isSiteAdmin: boolean, isPrivileged: boolean): boolean {
	return isAdmin || isSiteAdmin || isPrivileged;
}

function lessonGroupEditLoaded(initial: unknown): boolean {
	return initial != null;
}

function lessonGroupOfferingMax(offering: { max_participants: number } | undefined): number {
	if (!offering) return 1;
	return offering.max_participants;
}

function lessonGroupWizardSelections(params: {
	lessonTypes: LessonTypeOpt[];
	teachers: TeacherOpt[];
	lessonFormOptions: LessonFormOptionSnapshot[];
	form: { lessonTypeId: string | null; teacherUserId: string | null; lessonFormOptionId: string | null };
}) {
	return {
		selectedLessonType: params.lessonTypes.find((lt) => lt.id === params.form.lessonTypeId),
		selectedTeacher: params.teachers.find((teacher) => teacher.userId === params.form.teacherUserId),
		selectedOption: params.lessonFormOptions.find((option) => option.id === params.form.lessonFormOptionId),
	};
}

function lessonGroupWizardEndDate(endDate: string): string {
	if (endDate) return endDate;
	return lessonGroupDefaultEndDate();
}

function useLessonGroupWizardRoute() {
	const { id } = useParams<{ id: string }>();
	const isEditMode = isLessonGroupWizardEditMode(id);
	const navigate = useNavigate();
	const { isAdmin, isSiteAdmin, isPrivileged, isLoading: authLoading } = useAuth();
	return {
		id,
		isEditMode,
		navigate,
		authLoading,
		canEdit: canEditLessonGroupWizard(isAdmin, isSiteAdmin, isPrivileged),
	};
}

function useLessonGroupWizardCatalog(lessonTypeId: string | null, lessonFormId: string | null) {
	return {
		lessonTypes: useLessonGroupTypes(),
		offerings: useOfferings(lessonTypeId),
		lessonFormOptions: useLessonFormOptions(lessonFormId),
		teachers: useLessonGroupTeachers(lessonTypeId),
		rooms: useLessonGroupClassRooms(),
	};
}

function useLessonGroupWizardActions(params: {
	form: ReturnType<typeof useLessonGroupForm>['form'];
	setForm: ReturnType<typeof useLessonGroupForm>['setForm'];
	rooms: ReturnType<typeof useLessonGroupClassRooms>;
	selectedOffering: ReturnType<typeof useOfferings>[number] | undefined;
	isEditMode: boolean;
	groupId: string | undefined;
	navigate: ReturnType<typeof useNavigate>;
}) {
	const { form, setForm, rooms, selectedOffering, isEditMode, groupId, navigate } = params;
	const [saving, setSaving] = useState(false);
	const [partialOpen, setPartialOpen] = useState(false);
	const clearSlot = useCallback(() => setForm((f) => ({ ...f, slot: null })), [setForm]);
	const handleSlotClick = useCallback(
		(slot: Parameters<typeof handleLessonGroupSlotClick>[0]) =>
			handleLessonGroupSlotClick(slot, setForm, setPartialOpen, rooms, lessonGroupOfferingMax(selectedOffering)),
		[rooms, selectedOffering, setForm],
	);
	const handleSave = useCallback(
		() => runLessonGroupWizardSave({ form, isEditMode, groupId, navigate, setSaving }),
		[form, isEditMode, groupId, navigate],
	);
	return { saving, partialOpen, setPartialOpen, clearSlot, handleSlotClick, handleSave };
}

export function useLessonGroupWizard() {
	const route = useLessonGroupWizardRoute();
	const { loading: loadingGroup, initial } = useLessonGroupEditLoad(
		route.id,
		route.isEditMode,
		lessonGroupDefaultEndDate(),
	);
	const { form, setForm, formUpdaters } = useLessonGroupForm(initial);
	const catalog = useLessonGroupWizardCatalog(form.lessonTypeId, form.lessonFormId);
	const selectedOffering = catalog.offerings.find((offering) => offering.id === form.lessonFormId);
	const steps = useLessonGroupWizardSteps(form, lessonGroupEditLoaded(initial), selectedOffering, route.isEditMode);
	const { slots, loadingSlots } = useLessonGroupTeacherSlots({
		step: steps.step,
		teacherUserId: form.teacherUserId,
		startDate: form.startDate,
		endDate: lessonGroupWizardEndDate(form.endDate),
		durationMinutes: form.durationMinutes,
		frequency: form.frequency,
		isEditMode: route.isEditMode,
		groupId: route.id,
	});
	const selected = lessonGroupWizardSelections({
		lessonTypes: catalog.lessonTypes,
		teachers: catalog.teachers,
		lessonFormOptions: catalog.lessonFormOptions,
		form,
	});
	const actions = useLessonGroupWizardActions({
		form,
		setForm,
		rooms: catalog.rooms,
		selectedOffering,
		isEditMode: route.isEditMode,
		groupId: route.id,
		navigate: route.navigate,
	});

	return {
		authLoading: route.authLoading,
		canEdit: route.canEdit,
		isEditMode: route.isEditMode,
		loading: loadingGroup,
		saving: actions.saving,
		form,
		formUpdaters,
		lessonTypes: catalog.lessonTypes,
		offerings: catalog.offerings,
		lessonFormOptions: catalog.lessonFormOptions,
		teachers: catalog.teachers,
		rooms: catalog.rooms,
		slots,
		loadingSlots,
		selectedLessonType: selected.selectedLessonType,
		selectedOffering,
		selectedOption: selected.selectedOption,
		selectedTeacher: selected.selectedTeacher,
		partialOpen: actions.partialOpen,
		setPartialOpen: actions.setPartialOpen,
		clearSlot: actions.clearSlot,
		handleSlotClick: actions.handleSlotClick,
		handleSave: actions.handleSave,
		navigate: route.navigate,
		...steps,
	};
}

export type LessonGroupWizardState = ReturnType<typeof useLessonGroupWizard>;
