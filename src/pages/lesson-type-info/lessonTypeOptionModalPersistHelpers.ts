import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import {
	buildOptionFormRow,
	persistExistingOptionUpdate,
	persistNewOptionInsert,
} from '@/pages/lesson-type-info/lessonTypeOptionPersistence';
import type { OptionModalFormState, OptionRowWithKey } from '@/pages/lesson-type-info/types';
import type { LessonTypeRow, OfferingOptionRow } from '@/types/lesson-agreements';

interface RunPersistExistingOptionFlowParams {
	editing: OptionRowWithKey;
	modalForm: OptionModalFormState;
	priceAdult: number;
	isEditMode: boolean;
	lessonType: LessonTypeRow | null;
	setOptions: Dispatch<SetStateAction<OfferingOptionRow[]>>;
	setSaving: (saving: boolean) => void;
}

export async function runPersistExistingOptionFlow(params: RunPersistExistingOptionFlowParams): Promise<boolean> {
	if (!params.isEditMode || !params.lessonType || !params.editing.id) return true;

	params.setSaving(true);
	try {
		const ok = await persistExistingOptionUpdate(params.editing, params.modalForm);
		if (!ok) return false;

		const dbPayload = {
			duration_minutes: parseInt(params.modalForm.duration_minutes, 10),
			frequency: params.modalForm.frequency,
			price_adult_cents: Math.round(params.priceAdult * 100),
			price_youth_cents: Math.round((parseFloat(params.modalForm.price_youth) || 0) * 100),
		};
		params.setOptions((prev) =>
			prev.map((option) => (option.id === params.editing.id ? { ...option, ...dbPayload } : option)),
		);
		toast.success('Optie bijgewerkt');
		return true;
	} catch (error) {
		console.error(error);
		toast.error('Fout bij opslaan optie');
		return false;
	} finally {
		params.setSaving(false);
	}
}

interface RunPersistNewOptionFlowParams {
	editing: OptionRowWithKey;
	modalForm: OptionModalFormState;
	priceAdult: number;
	isEditMode: boolean;
	lessonType: LessonTypeRow | null;
	offeringId: string | null;
	setOptionsForm: Dispatch<SetStateAction<OptionRowWithKey[]>>;
	setOptions: Dispatch<SetStateAction<OfferingOptionRow[]>>;
	setSaving: (saving: boolean) => void;
}

export async function runPersistNewOptionFlow(params: RunPersistNewOptionFlowParams): Promise<boolean> {
	params.setOptionsForm((prev) => [...prev, buildOptionFormRow(params.editing, params.modalForm)]);

	if (!params.isEditMode || !params.lessonType || !params.offeringId) {
		toast.success('Optie toegevoegd');
		return true;
	}

	params.setSaving(true);
	try {
		const inserted = await persistNewOptionInsert(params.offeringId, params.modalForm);
		if (!inserted) {
			params.setOptionsForm((prev) => prev.filter((row) => row._newId !== params.editing._newId));
			return false;
		}

		params.setOptions((prev) => [...prev, inserted]);
		params.setOptionsForm((prev) => {
			const next = [...prev];
			const lastIndex = next.length - 1;
			next[lastIndex] = { ...next[lastIndex], id: inserted.id };
			return next;
		});
		toast.success('Optie toegevoegd');
		return true;
	} catch (error) {
		console.error(error);
		toast.error('Fout bij opslaan optie');
		params.setOptionsForm((prev) => prev.filter((row) => row._newId !== params.editing._newId));
		return false;
	} finally {
		params.setSaving(false);
	}
}
