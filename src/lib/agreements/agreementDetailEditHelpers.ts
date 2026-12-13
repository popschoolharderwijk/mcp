import type { OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import type { SlotWithStatus } from '@/lib/agreementSlots';
import { computeCommitmentEnd } from '@/lib/agreements/commitmentHelpers';
import { normalizeTime } from '@/lib/time/time-format';
import type { AgreementTableRow, LessonFrequency } from '@/types/lesson-agreements';

type AgreementLessonOptionUpdatePayload = {
	duration_minutes: number;
	frequency: LessonFrequency;
	price_per_lesson: number;
};

type AgreementTeacherSlotUpdatePayload = {
	teacher_user_id: string;
	day_of_week: number;
	start_time: string;
};

export function buildAgreementLessonOptionUpdatePayload(snapshot: OptionSnapshot): AgreementLessonOptionUpdatePayload {
	return {
		duration_minutes: snapshot.duration_minutes,
		frequency: snapshot.frequency,
		price_per_lesson: snapshot.price_per_lesson,
	};
}

export function hasAgreementLessonOptionChanged(
	agreement: Pick<AgreementTableRow, 'duration_minutes' | 'frequency' | 'price_per_lesson'>,
	snapshot: OptionSnapshot,
): boolean {
	return (
		agreement.duration_minutes !== snapshot.duration_minutes ||
		agreement.frequency !== snapshot.frequency ||
		agreement.price_per_lesson !== snapshot.price_per_lesson
	);
}

export function buildAgreementTeacherSlotUpdatePayload(input: {
	teacherUserId: string;
	slot: SlotWithStatus;
}): AgreementTeacherSlotUpdatePayload {
	return {
		teacher_user_id: input.teacherUserId,
		day_of_week: input.slot.day_of_week,
		start_time: normalizeTime(input.slot.start_time),
	};
}

function hasAgreementTeacherSlotChanged(
	agreement: Pick<AgreementTableRow, 'teacher_user_id' | 'day_of_week' | 'start_time'>,
	input: { teacherUserId: string; slot: SlotWithStatus },
): boolean {
	if (input.teacherUserId !== agreement.teacher_user_id) return true;
	if (input.slot.day_of_week !== agreement.day_of_week) return true;
	return normalizeTime(input.slot.start_time) !== normalizeTime(agreement.start_time);
}

export function canSaveAgreementTeacherSlot(input: {
	teacherUserId: string | null;
	slot: SlotWithStatus | null;
	isTeacherOwnStudent: boolean;
	agreement?: Pick<AgreementTableRow, 'teacher_user_id' | 'day_of_week' | 'start_time'>;
}): boolean {
	if (!input.teacherUserId || !input.slot) return false;
	if (input.slot.status === 'occupied') return false;
	if (input.isTeacherOwnStudent) return false;
	if (
		input.agreement &&
		!hasAgreementTeacherSlotChanged(input.agreement, {
			teacherUserId: input.teacherUserId,
			slot: input.slot,
		})
	) {
		return false;
	}
	return true;
}

/** Inline detail edits are staff-only and blocked for duo/group agreements. */
export function canInlineEditAgreementFields(
	agreement: Pick<AgreementTableRow, 'duo_pair_id' | 'lesson_group_id'>,
	isPrivileged: boolean,
): boolean {
	if (!isPrivileged) return false;
	if (agreement.duo_pair_id) return false;
	if (agreement.lesson_group_id) return false;
	return true;
}

/** Period edits are blocked after privileged cancellation (keeps Opgezegd per … in sync). */
export function canInlineEditAgreementPeriod(
	agreement: Pick<AgreementTableRow, 'duo_pair_id' | 'lesson_group_id' | 'cancellation_requested_at'>,
	isPrivileged: boolean,
): boolean {
	if (!canInlineEditAgreementFields(agreement, isPrivileged)) return false;
	if (agreement.cancellation_requested_at) return false;
	return true;
}

/** Dutch UI reason when staff cannot change the lesson option; null when editable. */
export function agreementLessonOptionEditBlockedReason(
	agreement: Pick<AgreementTableRow, 'duo_pair_id' | 'lesson_group_id' | 'stripe_schedule_id'>,
): string | null {
	if (agreement.duo_pair_id) {
		return 'Lestype kan niet worden gewijzigd bij een duo-overeenkomst.';
	}
	if (agreement.lesson_group_id) {
		return 'Lestype kan niet worden gewijzigd bij een groepsles.';
	}
	if (hasAgreementStripeSchedule(agreement)) {
		return 'Lestype kan niet worden gewijzigd door de gekoppelde Stripe-facturering.';
	}
	return null;
}

export function canInlineEditAgreementLessonOption(
	agreement: Pick<AgreementTableRow, 'duo_pair_id' | 'lesson_group_id' | 'stripe_schedule_id'>,
	isPrivileged: boolean,
): boolean {
	if (!isPrivileged) return false;
	return agreementLessonOptionEditBlockedReason(agreement) === null;
}

export function getCurrentAgreementSlotForTeacher(
	agreement: Pick<AgreementTableRow, 'teacher_user_id' | 'day_of_week' | 'start_time'>,
	teacherUserId: string | null,
): { day_of_week: number; start_time: string } | null {
	if (!teacherUserId || teacherUserId !== agreement.teacher_user_id) return null;
	return { day_of_week: agreement.day_of_week, start_time: agreement.start_time };
}

export function buildAgreementSlotSelection(
	agreement: Pick<AgreementTableRow, 'day_of_week' | 'start_time'>,
	roomName: string | null,
): SlotWithStatus {
	return {
		day_of_week: agreement.day_of_week,
		start_time: agreement.start_time,
		end_time: agreement.start_time,
		status: 'free',
		totalOccurrences: 0,
		occupiedOccurrences: 0,
		roomName,
	};
}

/** Prefer the loaded grid row so status (free/partial/occupied) matches the calendar. */
export function syncAgreementSlotWithLoadedSlots(
	slots: ReadonlyArray<SlotWithStatus>,
	selected: SlotWithStatus | null,
): SlotWithStatus | null {
	if (!selected) return null;
	const selectedTime = normalizeTime(selected.start_time);
	return (
		slots.find(
			(slot) => slot.day_of_week === selected.day_of_week && normalizeTime(slot.start_time) === selectedTime,
		) ?? selected
	);
}

export function agreementOptionSnapshotFromRow(
	agreement: Pick<AgreementTableRow, 'duration_minutes' | 'frequency' | 'price_per_lesson'>,
): OptionSnapshot {
	return {
		duration_minutes: agreement.duration_minutes,
		frequency: agreement.frequency,
		price_per_lesson: agreement.price_per_lesson,
	};
}

export type AgreementPeriodDraft = {
	startDate: string;
	endDate: string;
};

export function agreementPeriodFromRow(
	agreement: Pick<AgreementTableRow, 'start_date' | 'end_date'>,
): AgreementPeriodDraft {
	return {
		startDate: agreement.start_date,
		endDate: agreement.end_date?.trim() ? agreement.end_date : '',
	};
}

export function isAgreementPeriodRangeValid(draft: AgreementPeriodDraft, commitmentEnd?: string | null): boolean {
	if (!draft.startDate) return false;
	const trimmedEnd = draft.endDate.trim();
	if (!trimmedEnd) return true;
	if (trimmedEnd < draft.startDate) return false;
	if (commitmentEnd && trimmedEnd < commitmentEnd) return false;
	return true;
}

/** Stored commitment_end wins while start_date is unchanged; otherwise recompute from settings. */
export function commitmentEndForPeriodDraft(
	draft: AgreementPeriodDraft,
	agreement: Pick<AgreementTableRow, 'start_date'> & { commitment_end?: string | null },
	minCommitmentMonths?: number,
): string | null {
	if (draft.startDate === agreement.start_date && agreement.commitment_end) {
		return agreement.commitment_end;
	}
	if (minCommitmentMonths != null && draft.startDate.trim()) {
		return computeCommitmentEnd(draft.startDate, minCommitmentMonths);
	}
	return agreement.commitment_end ?? null;
}

export function hasAgreementPeriodChanged(
	agreement: Pick<AgreementTableRow, 'start_date' | 'end_date'>,
	draft: AgreementPeriodDraft,
): boolean {
	const current = agreementPeriodFromRow(agreement);
	return current.startDate !== draft.startDate || current.endDate !== draft.endDate;
}

export function hasAgreementStripeSchedule(agreement: Pick<AgreementTableRow, 'stripe_schedule_id'>): boolean {
	return Boolean(agreement.stripe_schedule_id);
}

export function canSaveAgreementPeriod(
	agreement: Pick<AgreementTableRow, 'start_date' | 'end_date' | 'stripe_schedule_id'> & {
		commitment_end?: string | null;
		cancellation_requested_at?: string | null;
	},
	draft: AgreementPeriodDraft,
	minCommitmentMonths?: number,
): boolean {
	if (agreement.cancellation_requested_at) return false;
	const commitmentEnd = commitmentEndForPeriodDraft(draft, agreement, minCommitmentMonths);
	if (!isAgreementPeriodRangeValid(draft, commitmentEnd)) return false;
	if (!hasAgreementPeriodChanged(agreement, draft)) return false;
	if (hasAgreementStripeSchedule(agreement) && draft.startDate !== agreement.start_date) return false;
	return true;
}
