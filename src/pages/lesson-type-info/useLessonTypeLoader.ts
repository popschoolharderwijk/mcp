import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
	mapLessonTypeRowToForm,
	resolveLessonTypeLoadFailure,
	shouldSkipLessonTypeLoad,
} from '@/lib/lesson-types/lessonTypeLoaderHelpers';
import { emptyLessonTypeForm } from '@/pages/lesson-type-info/constants';
import type { LessonTypeLinkedFormRow } from '@/pages/lesson-type-info/LessonTypeLinkedFormsPanel';
import type {
	LessonFormRow,
	LessonTypeFormState,
	LessonTypeLessonFormRow,
	LessonTypeRow,
} from '@/types/lesson-agreements';

interface UseLessonTypeLoaderParams {
	id: string | undefined;
	isEditMode: boolean;
	authLoading: boolean;
}

function mapLinkedFormRows(forms: LessonFormRow[], links: LessonTypeLessonFormRow[]): LessonTypeLinkedFormRow[] {
	const linkByForm = new Map(links.map((row) => [row.lesson_form_id, row]));
	return forms.map((form) => {
		const link = linkByForm.get(form.id);
		return {
			...form,
			linked: Boolean(link),
			link_is_active: link?.is_active ?? false,
		};
	});
}

export function useLessonTypeLoader({ id, isEditMode, authLoading }: UseLessonTypeLoaderParams) {
	const navigate = useNavigate();
	const [loading, setLoading] = useState(isEditMode);
	const [lessonType, setLessonType] = useState<LessonTypeRow | null>(null);
	const [linkedForms, setLinkedForms] = useState<LessonTypeLinkedFormRow[]>([]);
	const [form, setForm] = useState<LessonTypeFormState>(emptyLessonTypeForm);
	const [linkSaving, setLinkSaving] = useState(false);

	const loadLinkedForms = useCallback(async (lessonTypeId: string) => {
		const [{ data: forms }, { data: links }] = await Promise.all([
			supabase.from('lesson_forms').select('*').order('name'),
			supabase.from('lesson_type_lesson_forms').select('*').eq('lesson_type_id', lessonTypeId),
		]);
		setLinkedForms(
			mapLinkedFormRows(
				(forms as LessonFormRow[] | null) ?? [],
				(links as LessonTypeLessonFormRow[] | null) ?? [],
			),
		);
	}, []);

	const loadLessonType = useCallback(async () => {
		if (shouldSkipLessonTypeLoad(id)) return;

		setLoading(true);
		const { data: typeData, error: typeError } = await supabase
			.from('lesson_types')
			.select('*')
			.eq('id', id as string)
			.single();

		if (resolveLessonTypeLoadFailure(typeError, typeData)) {
			setLoading(false);
			toast.error('Lestype niet gevonden');
			navigate('/lesson-types', { replace: true });
			return;
		}

		setLessonType(typeData as LessonTypeRow);
		setForm(mapLessonTypeRowToForm(typeData as LessonTypeRow));
		await loadLinkedForms(id as string);
		setLoading(false);
	}, [id, loadLinkedForms, navigate]);

	useEffect(() => {
		if (authLoading) return;
		if (isEditMode) {
			void loadLessonType();
			return;
		}
		setForm(emptyLessonTypeForm);
		setLinkedForms([]);
	}, [authLoading, isEditMode, loadLessonType]);

	return {
		loading,
		lessonType,
		linkedForms,
		form,
		setForm,
		linkSaving,
		setLinkSaving,
		reloadLinkedForms: async () => {
			if (!lessonType) return;
			await loadLinkedForms(lessonType.id);
		},
	};
}
