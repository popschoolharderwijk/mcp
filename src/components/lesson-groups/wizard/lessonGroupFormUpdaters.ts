import type { Dispatch, SetStateAction } from 'react';
import type { LessonGroupFormState } from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';

type LessonGroupFormUpdaters = {
	setLessonTypeId: (lessonTypeId: string | null) => void;
	setOfferingId: (lessonFormId: string | null) => void;
	setLessonFormOption: (
		option: {
			id: string;
			duration_minutes: number;
			frequency: LessonGroupFormState['frequency'];
			price_youth_cents: number;
			price_adult_cents: number;
		} | null,
	) => void;
	setStartDate: (startDate: string | null) => void;
	setEndDate: (endDate: string | null) => void;
	setTeacherUserId: (teacherUserId: string | null) => void;
	setRoomId: (roomId: string | null) => void;
	setMemberIds: (memberIds: string[]) => void;
};

function applyLessonGroupLessonFormOption(
	form: LessonGroupFormState,
	option: Parameters<LessonGroupFormUpdaters['setLessonFormOption']>[0],
): LessonGroupFormState {
	if (!option) {
		return { ...form, lessonFormOptionId: null, priceYouthCents: 0, priceAdultCents: 0, slot: null };
	}
	return {
		...form,
		lessonFormOptionId: option.id,
		durationMinutes: option.duration_minutes,
		frequency: option.frequency,
		priceYouthCents: option.price_youth_cents,
		priceAdultCents: option.price_adult_cents,
		slot: null,
	};
}

export function createLessonGroupFormUpdaters(
	setForm: Dispatch<SetStateAction<LessonGroupFormState>>,
): LessonGroupFormUpdaters {
	return {
		setLessonTypeId: (lessonTypeId) =>
			setForm((f) => ({
				...f,
				lessonTypeId,
				lessonFormId: null,
				lessonFormOptionId: null,
				teacherUserId: null,
				slot: null,
				roomId: null,
				memberIds: [],
			})),
		setOfferingId: (lessonFormId) =>
			setForm((f) => ({
				...f,
				lessonFormId,
				lessonFormOptionId: null,
				slot: null,
				memberIds: [],
			})),
		setLessonFormOption: (option) => setForm((f) => applyLessonGroupLessonFormOption(f, option)),
		setStartDate: (startDate) => setForm((f) => ({ ...f, startDate: startDate ?? '', slot: null })),
		setEndDate: (endDate) => setForm((f) => ({ ...f, endDate: endDate ?? '', slot: null })),
		setTeacherUserId: (teacherUserId) => setForm((f) => ({ ...f, teacherUserId, slot: null, roomId: null })),
		setRoomId: (roomId) => setForm((f) => ({ ...f, roomId })),
		setMemberIds: (memberIds) => setForm((f) => ({ ...f, memberIds })),
	};
}
