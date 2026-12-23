import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { mapLessonFormRowToForm } from '@/lib/lesson-forms/lessonFormFormHelpers';
import type { LessonFormSubjectRow } from '@/pages/lesson-form-info/LessonFormSubjectsPanel';
import { emptyOfferingForm, type OfferingFormState } from '@/pages/lesson-type-info/types';
import type { LessonFormRow, LessonTypeLessonFormRow, LessonTypeRow } from '@/types/lesson-agreements';

interface UseLessonFormLoaderParams {
	id: string | undefined;
	isEditMode: boolean;
	authLoading: boolean;
	hasAccess: boolean;
}

function shouldSkipLessonFormLoad(id: string | undefined, isEditMode: boolean): boolean {
	if (!isEditMode) return true;
	return !id || id === 'new';
}

function lessonFormLoadFailed(error: unknown, data: unknown): boolean {
	return Boolean(error) || !data;
}

function mapSubjectRows(types: LessonTypeRow[], links: LessonTypeLessonFormRow[]): LessonFormSubjectRow[] {
	const linkByType = new Map(links.map((row) => [row.lesson_type_id, row]));
	return types.map((type) => {
		const link = linkByType.get(type.id);
		return {
			...type,
			linked: Boolean(link),
			link_is_active: link?.is_active ?? false,
		};
	});
}

export function useLessonFormLoader({ id, isEditMode, authLoading, hasAccess }: UseLessonFormLoaderParams) {
	const navigate = useNavigate();
	const [loading, setLoading] = useState(isEditMode);
	const [lessonForm, setLessonForm] = useState<LessonFormRow | null>(null);
	const [form, setForm] = useState<OfferingFormState>(emptyOfferingForm);
	const [subjects, setSubjects] = useState<LessonFormSubjectRow[]>([]);
	const [subjectsSaving, setSubjectsSaving] = useState(false);

	const loadSubjects = useCallback(async (lessonFormId: string) => {
		const [{ data: types }, { data: links }] = await Promise.all([
			supabase.from('lesson_types').select('*').order('name'),
			supabase.from('lesson_type_lesson_forms').select('*').eq('lesson_form_id', lessonFormId),
		]);
		setSubjects(
			mapSubjectRows((types as LessonTypeRow[] | null) ?? [], (links as LessonTypeLessonFormRow[] | null) ?? []),
		);
	}, []);

	const loadLessonForm = useCallback(async () => {
		if (shouldSkipLessonFormLoad(id, isEditMode)) return;
		setLoading(true);
		const { data, error } = await supabase
			.from('lesson_forms')
			.select('*')
			.eq('id', id as string)
			.maybeSingle();
		if (lessonFormLoadFailed(error, data)) {
			toast.error('Lesvorm niet gevonden');
			navigate('/lesson-forms', { replace: true });
			setLoading(false);
			return;
		}
		setLessonForm(data as LessonFormRow);
		setForm(mapLessonFormRowToForm(data as LessonFormRow));
		setLoading(false);
	}, [id, isEditMode, navigate]);

	useEffect(() => {
		if (authLoading || !hasAccess) return;
		if (isEditMode) {
			void loadLessonForm();
			return;
		}
		setLessonForm(null);
		setForm(emptyOfferingForm);
		setLoading(false);
	}, [authLoading, hasAccess, isEditMode, loadLessonForm]);

	useEffect(() => {
		if (!lessonForm) return;
		void loadSubjects(lessonForm.id);
	}, [lessonForm, loadSubjects]);

	return {
		loading,
		lessonForm,
		setLessonForm,
		form,
		setForm,
		subjects,
		subjectsSaving,
		setSubjectsSaving,
		reloadSubjects: async () => {
			if (!lessonForm) return;
			await loadSubjects(lessonForm.id);
		},
	};
}
