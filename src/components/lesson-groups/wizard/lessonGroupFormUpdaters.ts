import type { Dispatch, SetStateAction } from 'react';
import type { LessonGroupFormState } from '@/components/lesson-groups/wizard/lessonGroupWizardTypes';

type LessonGroupFormUpdaters = {
	setLessonTypeId: (lessonTypeId: string | null) => void;
	setOfferingId: (offeringId: string | null) => void;
	setOfferingOption: (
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

function applyLessonGroupOfferingOption(
	form: LessonGroupFormState,
	option: Parameters<LessonGroupFormUpdaters['setOfferingOption']>[0],
): LessonGroupFormState {
	if (!option) {
		return { ...form, offeringOptionId: null, priceYouthCents: 0, priceAdultCents: 0, slot: null };
	}
	return {
		...form,
		offeringOptionId: option.id,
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
				offeringId: null,
				offeringOptionId: null,
				teacherUserId: null,
				slot: null,
				roomId: null,
				memberIds: [],
			})),
		setOfferingId: (offeringId) =>
			setForm((f) => ({
				...f,
				offeringId,
				offeringOptionId: null,
				slot: null,
				memberIds: [],
			})),
		setOfferingOption: (option) => setForm((f) => applyLessonGroupOfferingOption(f, option)),
		setStartDate: (startDate) => setForm((f) => ({ ...f, startDate: startDate ?? '', slot: null })),
		setEndDate: (endDate) => setForm((f) => ({ ...f, endDate: endDate ?? '', slot: null })),
		setTeacherUserId: (teacherUserId) => setForm((f) => ({ ...f, teacherUserId, slot: null, roomId: null })),
		setRoomId: (roomId) => setForm((f) => ({ ...f, roomId })),
		setMemberIds: (memberIds) => setForm((f) => ({ ...f, memberIds })),
	};
}
