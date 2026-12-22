import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import {
	mapLessonTypeOptionsToForm,
	mapLessonTypeRowToForm,
	resolveLessonTypeLoadFailure,
	shouldSkipLessonTypeLoad,
} from '@/lib/lesson-types/lessonTypeLoaderHelpers';
import { emptyLessonTypeForm } from '@/pages/lesson-type-info/constants';
import type { OptionRowWithKey } from '@/pages/lesson-type-info/types';
import type { LessonTypeFormState, LessonTypeRow, OfferingOptionRow, OfferingRow } from '@/types/lesson-agreements';

interface UseLessonTypeLoaderParams {
	id: string | undefined;
	isEditMode: boolean;
	authLoading: boolean;
}

function applyLoadedLessonTypeOfferings(params: {
	typeData: LessonTypeRow;
	offeringsData: OfferingRow[] | null;
	setLessonType: (row: LessonTypeRow) => void;
	setForm: (form: LessonTypeFormState) => void;
	setOfferings: (rows: OfferingRow[]) => void;
	setSelectedOfferingId: (id: string | null) => void;
	setOptions: (rows: OfferingOptionRow[]) => void;
	setOptionsForm: (rows: OptionRowWithKey[]) => void;
}): void {
	const typedOfferings = offeringRowsOrEmpty(params.offeringsData);
	const firstOfferingId = firstOfferingIdOrNull(typedOfferings);
	params.setLessonType(params.typeData);
	params.setForm(mapLessonTypeRowToForm(params.typeData));
	params.setOfferings(typedOfferings);
	params.setSelectedOfferingId(firstOfferingId);
	if (firstOfferingId) return;
	params.setOptions([]);
	params.setOptionsForm([]);
}

function offeringRowsOrEmpty(offeringsData: OfferingRow[] | null): OfferingRow[] {
	if (!offeringsData) return [];
	return offeringsData;
}

function firstOfferingIdOrNull(offerings: OfferingRow[]): string | null {
	if (offerings.length === 0) return null;
	return offerings[0].id;
}

export function useLessonTypeLoader({ id, isEditMode, authLoading }: UseLessonTypeLoaderParams) {
	const navigate = useNavigate();
	const [loading, setLoading] = useState(isEditMode);
	const [lessonType, setLessonType] = useState<LessonTypeRow | null>(null);
	const [offerings, setOfferings] = useState<OfferingRow[]>([]);
	const [selectedOfferingId, setSelectedOfferingId] = useState<string | null>(null);
	const [options, setOptions] = useState<OfferingOptionRow[]>([]);
	const [form, setForm] = useState<LessonTypeFormState>(emptyLessonTypeForm);
	const [optionsForm, setOptionsForm] = useState<OptionRowWithKey[]>([]);

	const loadOptionsForOffering = useCallback(async (offeringId: string) => {
		const { data: optionsData } = await supabase
			.from('offering_options')
			.select('*')
			.eq('offering_id', offeringId)
			.order('duration_minutes')
			.order('frequency');
		const typedOptions = (optionsData as OfferingOptionRow[]) ?? [];
		setOptions(typedOptions);
		setOptionsForm(mapLessonTypeOptionsToForm(typedOptions));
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

		const { data: offeringsData } = await supabase
			.from('offerings')
			.select('*')
			.eq('lesson_type_id', id as string)
			.order('name');
		applyLoadedLessonTypeOfferings({
			typeData: typeData as LessonTypeRow,
			offeringsData: offeringsData as OfferingRow[] | null,
			setLessonType,
			setForm,
			setOfferings,
			setSelectedOfferingId,
			setOptions,
			setOptionsForm,
		});
		setLoading(false);
	}, [id, navigate]);

	useEffect(() => {
		if (authLoading) return;
		if (isEditMode) {
			void loadLessonType();
			return;
		}
		setForm(emptyLessonTypeForm);
		setOfferings([]);
		setSelectedOfferingId(null);
		setOptions([]);
		setOptionsForm([]);
	}, [authLoading, isEditMode, loadLessonType]);

	useEffect(() => {
		if (!isEditMode || !selectedOfferingId) return;
		void loadOptionsForOffering(selectedOfferingId);
	}, [isEditMode, loadOptionsForOffering, selectedOfferingId]);

	return {
		loading,
		lessonType,
		offerings,
		setOfferings,
		selectedOfferingId,
		setSelectedOfferingId,
		options,
		setOptions,
		form,
		setForm,
		optionsForm,
		setOptionsForm,
	};
}
