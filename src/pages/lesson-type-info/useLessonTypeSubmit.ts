import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { persistLessonType } from '@/pages/lesson-type-info/lessonTypeSubmit';
import {
	resolveLessonTypeCanSubmit,
	resolveLessonTypeSubmitLabels,
} from '@/pages/lesson-type-info/lessonTypeSubmitHelpers';
import { getLessonTypeFormValidationError } from '@/pages/lesson-type-info/validateLessonTypeForm';
import type { LessonTypeFormState, LessonTypeRow } from '@/types/lesson-agreements';

interface UseLessonTypeSubmitParams {
	isEditMode: boolean;
	lessonType: LessonTypeRow | null;
	form: LessonTypeFormState;
	setSaving: (saving: boolean) => void;
	saving: boolean;
}

export function useLessonTypeSubmit({ isEditMode, lessonType, form, setSaving, saving }: UseLessonTypeSubmitParams) {
	const navigate = useNavigate();
	const labels = resolveLessonTypeSubmitLabels(isEditMode);

	const handleSubmit = useCallback(async () => {
		const validationError = getLessonTypeFormValidationError(form);
		if (validationError) {
			toast.error(validationError);
			return;
		}

		setSaving(true);
		try {
			const saveResult = await persistLessonType({
				isEditMode,
				lessonType,
				form,
			});
			if (!saveResult.ok) return;

			toast.success(labels.successMessage);
			navigate('/lesson-types');
		} catch (error) {
			console.error('Error saving lesson type:', error);
			toast.error('Fout bij opslaan lestype', { description: 'Er is een onbekende fout opgetreden.' });
		} finally {
			setSaving(false);
		}
	}, [form, isEditMode, labels.successMessage, lessonType, navigate, setSaving]);

	const canSubmit = resolveLessonTypeCanSubmit(form, saving);

	return {
		handleSubmit,
		canSubmit,
		submitLabel: labels.submitLabel,
		savingLabel: labels.savingLabel,
	};
}
