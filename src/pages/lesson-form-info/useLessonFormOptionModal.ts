import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { DUPLICATE_OPTION_MESSAGE } from '@/pages/lesson-type-info/constants';
import {
	createNewOptionRow,
	emptyOptionModalForm,
	type OptionModalFormState,
	type OptionRowWithKey,
} from '@/pages/lesson-type-info/types';
import { buildOptionDbPayloadFromForm } from '@/pages/lesson-type-info/utils';
import type { LessonFormOptionRow } from '@/types/lesson-agreements';

function buildOptionModalFormFromEditing(editingOption: OptionRowWithKey): OptionModalFormState {
	return {
		duration_minutes: editingOption.duration_minutes,
		frequency: editingOption.frequency,
		price_youth: editingOption.price_youth,
		price_adult: editingOption.price_adult,
	};
}

function isEditingExistingOption(editingOption: OptionRowWithKey): boolean {
	return Boolean(editingOption.id);
}

export function getOptionModalValidationError(form: OptionModalFormState): string | null {
	const durationMinutes = parseInt(form.duration_minutes, 10);
	const priceYouth = parseFloat(form.price_youth);
	const priceAdult = parseFloat(form.price_adult);

	if (Number.isNaN(durationMinutes) || durationMinutes <= 0) {
		return 'Duur moet een positief getal zijn';
	}
	if (Number.isNaN(priceYouth) || priceYouth <= 0) {
		return 'Prijs jongeren moet een positief getal zijn';
	}
	if (Number.isNaN(priceAdult) || priceAdult <= 0) {
		return 'Prijs volwassenen moet een positief getal zijn';
	}

	return null;
}

function isOptionDuplicateCandidate(
	option: OptionRowWithKey,
	modalForm: OptionModalFormState,
	editingOption: OptionRowWithKey,
	isEditExisting: boolean,
): boolean {
	if (option.duration_minutes !== modalForm.duration_minutes) return false;
	if (option.frequency !== modalForm.frequency) return false;
	if (!isEditExisting) return true;
	return option.id !== editingOption.id && option._newId !== editingOption._newId;
}

export function isDuplicateOption(
	optionsForm: OptionRowWithKey[],
	modalForm: OptionModalFormState,
	editingOption: OptionRowWithKey,
	isEditExisting: boolean,
): boolean {
	return optionsForm.some((option) => isOptionDuplicateCandidate(option, modalForm, editingOption, isEditExisting));
}

async function persistExistingOptionUpdate(
	editingOption: OptionRowWithKey,
	modalForm: OptionModalFormState,
): Promise<boolean> {
	if (!editingOption.id) return false;

	const dbPayload = buildOptionDbPayloadFromForm(
		modalForm.duration_minutes,
		modalForm.frequency,
		modalForm.price_youth,
		modalForm.price_adult,
	);

	const { error } = await supabase.from('lesson_form_options').update(dbPayload).eq('id', editingOption.id);

	if (error) {
		if (error.code === '23505') {
			toast.error(DUPLICATE_OPTION_MESSAGE);
			return false;
		}
		toast.error('Fout bij bijwerken optie', { description: error.message });
		return false;
	}

	return true;
}

async function persistNewOptionInsert(
	lessonFormId: string,
	modalForm: OptionModalFormState,
): Promise<LessonFormOptionRow | null> {
	const dbPayload = buildOptionDbPayloadFromForm(
		modalForm.duration_minutes,
		modalForm.frequency,
		modalForm.price_youth,
		modalForm.price_adult,
	);

	const { data: inserted, error } = await supabase
		.from('lesson_form_options')
		.insert({ lesson_form_id: lessonFormId, ...dbPayload })
		.select()
		.single();

	if (error) {
		if (error.code === '23505') {
			toast.error(DUPLICATE_OPTION_MESSAGE);
		} else {
			toast.error('Fout bij opslaan optie', { description: error.message });
		}
		return null;
	}

	return inserted as LessonFormOptionRow;
}

async function deletePersistedOption(optionId: string): Promise<boolean> {
	const { error } = await supabase.from('lesson_form_options').delete().eq('id', optionId);
	if (error) {
		toast.error('Fout bij verwijderen optie', { description: error.message });
		return false;
	}
	return true;
}

function duplicateLessonFormOptionReason(
	optionsForm: OptionRowWithKey[],
	optionModalForm: OptionModalFormState,
	editingOption: OptionRowWithKey,
): string | null {
	if (!isDuplicateOption(optionsForm, optionModalForm, editingOption, isEditingExistingOption(editingOption))) {
		return null;
	}
	return 'Deze combinatie van duur en frequentie bestaat al voor deze lesvorm.';
}

function unsavedLessonFormReason(isEditMode: boolean, lessonFormId: string | null): string | null {
	if (isEditMode && lessonFormId) return null;
	return 'Lesvorm is nog niet opgeslagen';
}

function optionModalSaveBlockReason(
	optionsForm: OptionRowWithKey[],
	optionModalForm: OptionModalFormState,
	editingOption: OptionRowWithKey,
	isEditMode: boolean,
	lessonFormId: string | null,
): string | null {
	return (
		getOptionModalValidationError(optionModalForm) ??
		duplicateLessonFormOptionReason(optionsForm, optionModalForm, editingOption) ??
		unsavedLessonFormReason(isEditMode, lessonFormId)
	);
}

async function persistLessonFormOption(
	editingOption: OptionRowWithKey,
	optionModalForm: OptionModalFormState,
	lessonFormId: string,
): Promise<boolean> {
	if (editingOption.id) return persistExistingOptionUpdate(editingOption, optionModalForm);
	const inserted = await persistNewOptionInsert(lessonFormId, optionModalForm);
	return Boolean(inserted);
}

function preparedLessonFormOptionSave(args: {
	editingOption: OptionRowWithKey | null;
	optionsForm: OptionRowWithKey[];
	optionModalForm: OptionModalFormState;
	isEditMode: boolean;
	lessonFormId: string | null;
}): { editingOption: OptionRowWithKey; lessonFormId: string } | null {
	if (!args.editingOption) return null;
	const blocked = optionModalSaveBlockReason(
		args.optionsForm,
		args.optionModalForm,
		args.editingOption,
		args.isEditMode,
		args.lessonFormId,
	);
	if (blocked) {
		toast.error(blocked);
		return null;
	}
	if (!args.lessonFormId) return null;
	return { editingOption: args.editingOption, lessonFormId: args.lessonFormId };
}

function lessonFormOptionSaveToast(editingOption: OptionRowWithKey): string {
	if (editingOption.id) return 'Optie bijgewerkt';
	return 'Optie toegevoegd';
}

async function applySavedLessonFormOption(
	editingOption: OptionRowWithKey,
	loadOptions: () => Promise<void>,
	clearEditingOption: () => void,
): Promise<void> {
	await loadOptions();
	clearEditingOption();
	toast.success(lessonFormOptionSaveToast(editingOption));
}

async function runSaveLessonFormOption(args: {
	editingOption: OptionRowWithKey | null;
	optionsForm: OptionRowWithKey[];
	optionModalForm: OptionModalFormState;
	isEditMode: boolean;
	lessonFormId: string | null;
	setSaving: (saving: boolean) => void;
	loadOptions: () => Promise<void>;
	clearEditingOption: () => void;
}): Promise<void> {
	const prepared = preparedLessonFormOptionSave(args);
	if (!prepared) return;
	args.setSaving(true);
	try {
		const saved = await persistLessonFormOption(
			prepared.editingOption,
			args.optionModalForm,
			prepared.lessonFormId,
		);
		if (!saved) return;
		await applySavedLessonFormOption(prepared.editingOption, args.loadOptions, args.clearEditingOption);
	} finally {
		args.setSaving(false);
	}
}

async function runRemoveLessonFormOption(args: {
	optionToDelete: OptionRowWithKey | null;
	setSaving: (saving: boolean) => void;
	loadOptions: () => Promise<void>;
	clearOptionToDelete: () => void;
}): Promise<void> {
	if (!args.optionToDelete?.id) {
		args.clearOptionToDelete();
		return;
	}
	args.setSaving(true);
	const ok = await deletePersistedOption(args.optionToDelete.id);
	args.setSaving(false);
	if (!ok) return;
	await args.loadOptions();
	args.clearOptionToDelete();
	toast.success('Optie verwijderd');
}

function syncOptionModalForm(
	editingOption: OptionRowWithKey | null,
	setOptionModalForm: (form: OptionModalFormState) => void,
) {
	if (!editingOption) return;
	setOptionModalForm(buildOptionModalFormFromEditing(editingOption));
}

export function useLessonFormOptionModal(params: {
	optionsForm: OptionRowWithKey[];
	lessonFormId: string | null;
	isEditMode: boolean;
	loadOptions: () => Promise<void>;
}) {
	const [editingOption, setEditingOption] = useState<OptionRowWithKey | null>(null);
	const [optionToDelete, setOptionToDelete] = useState<OptionRowWithKey | null>(null);
	const [optionModalForm, setOptionModalForm] = useState<OptionModalFormState>(emptyOptionModalForm);
	const [saving, setSaving] = useState(false);
	const newOptionIdRef = useRef(0);

	useEffect(() => {
		syncOptionModalForm(editingOption, setOptionModalForm);
	}, [editingOption]);

	const addOption = useCallback(() => {
		setEditingOption(createNewOptionRow(`new-${++newOptionIdRef.current}`));
	}, []);

	const saveOptionInModal = useCallback(async () => {
		await runSaveLessonFormOption({
			editingOption,
			optionsForm: params.optionsForm,
			optionModalForm,
			isEditMode: params.isEditMode,
			lessonFormId: params.lessonFormId,
			setSaving,
			loadOptions: params.loadOptions,
			clearEditingOption: () => setEditingOption(null),
		});
	}, [
		editingOption,
		optionModalForm,
		params.isEditMode,
		params.lessonFormId,
		params.loadOptions,
		params.optionsForm,
	]);

	const confirmRemoveOption = useCallback(async () => {
		await runRemoveLessonFormOption({
			optionToDelete,
			setSaving,
			loadOptions: params.loadOptions,
			clearOptionToDelete: () => setOptionToDelete(null),
		});
	}, [optionToDelete, params.loadOptions]);

	return {
		editingOption,
		setEditingOption,
		optionToDelete,
		setOptionToDelete,
		optionModalForm,
		setOptionModalForm,
		addOption,
		saveOptionInModal,
		confirmRemoveOption,
		saving,
	};
}
