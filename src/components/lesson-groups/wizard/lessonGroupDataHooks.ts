import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
	shouldLoadLessonGroupEditData,
	shouldLoadLessonGroupTeacherSlots,
} from '@/components/lesson-groups/wizard/lessonGroupDataHooksHelpers';
import {
	fetchClassLessonTypes,
	fetchLessonFormOptions,
	fetchLessonFormsForLessonType,
	fetchLessonGroupForEdit,
	fetchLessonGroupTeacherSlots,
	fetchLessonGroupTeachers,
	type LessonGroupEditInitial,
} from '@/components/lesson-groups/wizard/lessonGroupDataLoadHelpers';
import type {
	LessonFormOpt,
	LessonFormOptionSnapshot,
	LessonTypeOpt,
	LGStep,
	TeacherOpt,
} from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import type { ClassRoomOption } from '@/lib/classes/classRoomHelpers';
import { loadClassRooms } from '@/lib/classes/classRoomLoad';
import type { LessonFrequency } from '@/types/lesson-agreements';

export function useLessonGroupTypes() {
	const [lessonTypes, setLessonTypes] = useState<LessonTypeOpt[]>([]);

	useEffect(() => {
		void fetchClassLessonTypes().then(setLessonTypes);
	}, []);

	return lessonTypes;
}

export function useOfferings(lessonTypeId: string | null) {
	const [offerings, setLessonForms] = useState<LessonFormOpt[]>([]);

	useEffect(() => {
		if (!lessonTypeId) {
			setLessonForms([]);
			return;
		}
		void fetchLessonFormsForLessonType(lessonTypeId).then(setLessonForms);
	}, [lessonTypeId]);

	return offerings;
}

export function useLessonFormOptions(lessonFormId: string | null) {
	const [options, setOptions] = useState<LessonFormOptionSnapshot[]>([]);

	useEffect(() => {
		if (!lessonFormId) {
			setOptions([]);
			return;
		}
		void fetchLessonFormOptions(lessonFormId).then(setOptions);
	}, [lessonFormId]);

	return options;
}

export function useLessonGroupEditLoad(id: string | undefined, isEditMode: boolean, defaultEndDate: string) {
	const navigate = useNavigate();
	const [loading, setLoading] = useState(isEditMode);
	const [initial, setInitial] = useState<LessonGroupEditInitial | null>(null);

	useEffect(() => {
		if (!shouldLoadLessonGroupEditData(isEditMode, id)) {
			setLoading(false);
			return;
		}
		void fetchLessonGroupForEdit(id, defaultEndDate, navigate).then((result) => {
			if (result) setInitial(result);
			setLoading(false);
		});
	}, [id, isEditMode, navigate, defaultEndDate]);

	return { loading, initial };
}

export function useLessonGroupTeachers(lessonTypeId: string | null) {
	const [teachers, setTeachers] = useState<TeacherOpt[]>([]);

	useEffect(() => {
		if (!lessonTypeId) {
			setTeachers([]);
			return;
		}
		void fetchLessonGroupTeachers(lessonTypeId).then(setTeachers);
	}, [lessonTypeId]);

	return teachers;
}

interface TeacherSlotsParams {
	step: LGStep;
	teacherUserId: string | null;
	startDate: string;
	endDate: string;
	durationMinutes: number;
	frequency: LessonFrequency;
	isEditMode: boolean;
	groupId: string | undefined;
}

export function useLessonGroupTeacherSlots(params: TeacherSlotsParams) {
	const [slots, setSlots] = useState<SlotWithStatus[]>([]);
	const [loadingSlots, setLoadingSlots] = useState(false);
	const { step, teacherUserId, startDate, endDate, durationMinutes, frequency, isEditMode, groupId } = params;

	useEffect(() => {
		if (!shouldLoadLessonGroupTeacherSlots({ step, teacherUserId, startDate, endDate })) {
			setSlots([]);
			return;
		}
		let active = true;
		setLoadingSlots(true);
		void fetchLessonGroupTeacherSlots({
			teacherUserId: teacherUserId as string,
			startDate,
			endDate,
			durationMinutes,
			frequency,
			isEditMode,
			groupId,
		}).then((statuses) => {
			if (!active) return;
			setSlots(statuses);
			setLoadingSlots(false);
		});
		return () => {
			active = false;
		};
	}, [step, teacherUserId, startDate, endDate, durationMinutes, frequency, groupId, isEditMode]);

	return { slots, loadingSlots };
}

export function useLessonGroupClassRooms() {
	const [rooms, setRooms] = useState<ClassRoomOption[]>([]);

	useEffect(() => {
		void loadClassRooms().then(setRooms);
	}, []);

	return rooms;
}
