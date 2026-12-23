import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
	buildLessonFormPersistPayload,
	mapLessonFormRowToForm,
	validateLessonFormForm,
} from '@/lib/lesson-forms/lessonFormFormHelpers';
import type { OfferingFormState } from '@/pages/lesson-type-info/types';
import type { LessonFormRow } from '@/types/lesson-agreements';

interface UseLessonFormSubmitParams {
	isEditMode: boolean;
	lessonForm: LessonFormRow | null;
	form: OfferingFormState;
	setLessonForm: (row: LessonFormRow) => void;
	setForm: (form: OfferingFormState) => void;
	setSaving: (saving: boolean) => void;
}

async function persistExistingLessonForm(lessonFormId: string, form: OfferingFormState): Promise<LessonFormRow | null> {
	const { data, error } = await supabase
		.from('lesson_forms')
		.update(buildLessonFormPersistPayload(form))
		.eq('id', lessonFormId)
		.select('*')
		.single();
	if (error || !data) {
		toast.error('Fout bij opslaan lesvorm', { description: error?.message });
		return null;
	}
	return data;
}

async function persistNewLessonForm(form: OfferingFormState): Promise<LessonFormRow | null> {
	const { data, error } = await supabase
		.from('lesson_forms')
		.insert(buildLessonFormPersistPayload(form))
		.select('*')
		.single();
	if (error || !data) {
		toast.error('Fout bij aanmaken lesvorm', { description: error?.message });
		return null;
	}
	return data;
}

async function persistLessonForm(
	isEditMode: boolean,
	lessonForm: LessonFormRow | null,
	form: OfferingFormState,
): Promise<LessonFormRow | null> {
	if (isEditMode && lessonForm) return persistExistingLessonForm(lessonForm.id, form);
	return persistNewLessonForm(form);
}

export function useLessonFormSubmit({
	isEditMode,
	lessonForm,
	form,
	setLessonForm,
	setForm,
	setSaving,
}: UseLessonFormSubmitParams) {
	const navigate = useNavigate();

	const saveForm = async () => {
		const errorMessage = validateLessonFormForm(form);
		if (errorMessage) {
			toast.error(errorMessage);
			return;
		}
		setSaving(true);
		const saved = await persistLessonForm(isEditMode, lessonForm, form);
		setSaving(false);
		if (!saved) return;
		if (isEditMode) {
			setLessonForm(saved);
			setForm(mapLessonFormRowToForm(saved));
			toast.success('Lesvorm opgeslagen');
			return;
		}
		toast.success('Lesvorm aangemaakt');
		navigate(`/lesson-forms/${saved.id}/lesvorm`);
	};

	return { saveForm };
}
