import type { LessonTypeFormState, LessonTypeRow } from '@/types/lesson-agreements';

type LessonTypeSaveMode = { kind: 'update'; lessonTypeId: string } | { kind: 'create' };

export function resolveLessonTypeSaveMode(
	isEditMode: boolean,
	lessonType: LessonTypeRow | null,
): LessonTypeSaveMode | null {
	if (isEditMode && lessonType) {
		return { kind: 'update', lessonTypeId: lessonType.id };
	}
	if (!isEditMode) {
		return { kind: 'create' };
	}
	return null;
}

export function resolveLessonTypeCanSubmit(form: LessonTypeFormState, saving: boolean): boolean {
	return !!form.name.trim() && !!form.icon.trim() && !!form.color.trim() && !saving;
}

export function resolveLessonTypeSubmitLabels(isEditMode: boolean): {
	submitLabel: string;
	savingLabel: string;
	successMessage: string;
} {
	if (isEditMode) {
		return {
			submitLabel: 'Opslaan',
			savingLabel: 'Opslaan...',
			successMessage: 'Lestype bijgewerkt',
		};
	}
	return {
		submitLabel: 'Toevoegen',
		savingLabel: 'Toevoegen...',
		successMessage: 'Lestype aangemaakt',
	};
}
