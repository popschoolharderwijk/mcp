import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppSettingsContext } from '@/components/AppSettingsProvider';
import type { DataTableColumn } from '@/components/ui/data-table';
import { supabase } from '@/integrations/supabase/client';
import { amountsFromLessonWeeks } from '@/lib/billing/billingLessonCountHelpers';
import { billingMonthsPerSchoolYear } from '@/lib/billing/schoolYear';
import { frequencyLabels } from '@/lib/frequencies';
import { mapLessonTypeOptionsToForm } from '@/lib/lesson-types/lessonTypeLoaderHelpers';
import type { SchoolYearSetting } from '@/lib/settings/appSettingsTypes';
import { useLessonFormOptionModal } from '@/pages/lesson-form-info/useLessonFormOptionModal';
import type { OptionRowWithKey } from '@/pages/lesson-type-info/types';
import { formatOptionPrice, optionSort } from '@/pages/lesson-type-info/utils';
import type { LessonFormOptionRow, LessonFormPaymentMode, LessonFrequency } from '@/types/lesson-agreements';

function createLessonFormOptionColumns(): DataTableColumn<OptionRowWithKey>[] {
	return [
		{
			key: 'duration_minutes',
			label: 'Duur (min)',
			sortable: true,
			sortValue: (opt) => parseInt(opt.duration_minutes, 10) || 0,
			className: 'w-[7.5rem] min-w-0 overflow-hidden',
			render: (opt) => `${opt.duration_minutes} min`,
		},
		{
			key: 'frequency',
			label: 'Frequentie',
			sortable: true,
			sortValue: (opt) => ['weekly', 'biweekly', 'monthly', 'daily'].indexOf(opt.frequency),
			className: 'w-[9rem] min-w-0 overflow-hidden',
			render: (opt) => frequencyLabels[opt.frequency],
		},
		{
			key: 'price_youth',
			label: 'Prijs jongeren (€)',
			sortable: true,
			sortValue: (opt) => parseFloat(opt.price_youth) || 0,
			className: 'w-[8rem] min-w-0',
			render: (opt) => formatOptionPrice(opt.price_youth),
		},
		{
			key: 'price_adult',
			label: 'Prijs volwassenen (€)',
			sortable: true,
			sortValue: (opt) => parseFloat(opt.price_adult) || 0,
			className: 'w-[8rem] min-w-0',
			render: (opt) => formatOptionPrice(opt.price_adult),
		},
	];
}

function monthlyPreviewLabel(
	priceInput: string,
	frequency: LessonFrequency,
	lessonWeeks: number,
	schoolYear: SchoolYearSetting,
): string {
	const cents = Math.round((parseFloat(priceInput) || 0) * 100);
	const amounts = amountsFromLessonWeeks({
		lessonWeeks,
		pricePerLessonCents: cents,
		billingMonths: billingMonthsPerSchoolYear(schoolYear),
		frequency,
	});
	return `€ ${(amounts.monthlyCents / 100).toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function monthlyPreviewColumn(
	key: 'monthly_youth' | 'monthly_adult',
	label: string,
	priceKey: 'price_youth' | 'price_adult',
	schoolYear: SchoolYearSetting,
): DataTableColumn<OptionRowWithKey> {
	return {
		key,
		label,
		sortable: true,
		sortValue: (opt) => parseFloat(opt[priceKey]) || 0,
		render: (opt) => monthlyPreviewLabel(opt[priceKey], opt.frequency, schoolYear.lesson_weeks, schoolYear),
	};
}

function buildLessonFormOptionColumns(
	paymentMode: LessonFormPaymentMode,
	schoolYear: SchoolYearSetting,
): DataTableColumn<OptionRowWithKey>[] {
	const columns = createLessonFormOptionColumns();
	if (paymentMode !== 'subscription') return columns;
	return [
		...columns,
		monthlyPreviewColumn('monthly_youth', 'Maand jongeren', 'price_youth', schoolYear),
		monthlyPreviewColumn('monthly_adult', 'Maand volwassenen', 'price_adult', schoolYear),
	];
}

async function loadLessonFormOptionRows(
	lessonFormId: string | null,
	setOptions: (rows: LessonFormOptionRow[]) => void,
	setOptionsForm: (rows: OptionRowWithKey[]) => void,
): Promise<void> {
	if (!lessonFormId) {
		setOptions([]);
		setOptionsForm([]);
		return;
	}
	const { data } = await supabase
		.from('lesson_form_options')
		.select('*')
		.eq('lesson_form_id', lessonFormId)
		.order('duration_minutes')
		.order('frequency');
	const rows = (data as LessonFormOptionRow[]) ?? [];
	setOptions(rows);
	setOptionsForm(mapLessonTypeOptionsToForm(rows));
}

function lessonFormOptionRowKey(opt: OptionRowWithKey, optionsForm: OptionRowWithKey[]): string {
	return opt.id ?? opt._newId ?? `opt-${optionsForm.indexOf(opt)}`;
}

export function useLessonFormOptions(params: {
	lessonFormId: string | null;
	paymentMode: LessonFormPaymentMode;
	isEditMode: boolean;
}) {
	const { settings } = useAppSettingsContext();
	const [options, setOptions] = useState<LessonFormOptionRow[]>([]);
	const [optionsForm, setOptionsForm] = useState<OptionRowWithKey[]>([]);

	const loadOptions = useCallback(async () => {
		await loadLessonFormOptionRows(params.lessonFormId, setOptions, setOptionsForm);
	}, [params.lessonFormId]);

	useEffect(() => {
		void loadOptions();
	}, [loadOptions]);

	const sortedOptionsForm = useMemo(() => optionsForm.toSorted(optionSort), [optionsForm]);
	const optionColumns = useMemo<DataTableColumn<OptionRowWithKey>[]>(
		() => buildLessonFormOptionColumns(params.paymentMode, settings.school_year),
		[params.paymentMode, settings.school_year],
	);

	const getOptionRowKey = useCallback(
		(opt: OptionRowWithKey) => lessonFormOptionRowKey(opt, optionsForm),
		[optionsForm],
	);

	const modal = useLessonFormOptionModal({
		optionsForm,
		lessonFormId: params.lessonFormId,
		isEditMode: params.isEditMode,
		loadOptions,
	});

	return {
		options,
		sortedOptionsForm,
		optionColumns,
		getOptionRowKey,
		...modal,
	};
}
