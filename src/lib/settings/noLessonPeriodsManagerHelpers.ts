import { snapNoLessonPeriodToWholeWeeks } from '@/lib/billing/lessonWeeksCheckHelpers';

type NoLessonPeriodDeleteOutcome = 'success' | 'error';

export function resolveNoLessonPeriodDeleteOutcome(
	error: unknown,
	deletedRows: { id: string }[] | null | undefined,
): NoLessonPeriodDeleteOutcome {
	if (error || !deletedRows?.length) return 'error';
	return 'success';
}

export function isNoLessonPeriodFormValid(name: string, startDate: string, endDate: string): boolean {
	if (name.trim().length === 0 || startDate.length === 0 || endDate.length === 0) return false;
	const snapped = snapNoLessonPeriodToWholeWeeks(startDate, endDate);
	return snapped.end_date >= snapped.start_date;
}

interface NoLessonPeriodPayload {
	name: string;
	start_date: string;
	end_date: string;
	description: string | null;
}

export interface NoLessonPeriodFormInput {
	name: string;
	start_date: string;
	end_date: string;
	description: string;
}

export function buildNoLessonPeriodPayload(form: NoLessonPeriodFormInput): NoLessonPeriodPayload {
	const trimmedDescription = form.description.trim();
	const snapped = snapNoLessonPeriodToWholeWeeks(form.start_date, form.end_date);
	return {
		name: form.name.trim(),
		start_date: snapped.start_date,
		end_date: snapped.end_date,
		description: trimmedDescription.length > 0 ? trimmedDescription : null,
	};
}

export type NoLessonPeriodSaveMode = 'create' | 'update';

export function resolveNoLessonPeriodSaveErrorToast(mode: NoLessonPeriodSaveMode): string {
	return mode === 'update' ? 'Fout bij bijwerken lesvrije periode' : 'Fout bij aanmaken lesvrije periode';
}

export function resolveNoLessonPeriodSaveSuccessToast(mode: NoLessonPeriodSaveMode): string {
	return mode === 'update' ? 'Lesvrije periode bijgewerkt' : 'Lesvrije periode aangemaakt';
}
