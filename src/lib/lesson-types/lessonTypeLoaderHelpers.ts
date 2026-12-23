import type { OptionRowWithKey } from '@/pages/lesson-type-info/types';
import { centsToInput } from '@/pages/lesson-type-info/utils';
import type { LessonFormOptionRow, LessonTypeFormState, LessonTypeRow } from '@/types/lesson-agreements';

export function shouldSkipLessonTypeLoad(id: string | undefined): boolean {
	return !id || id === 'new';
}

export function mapLessonTypeRowToForm(typeData: LessonTypeRow): LessonTypeFormState {
	return {
		name: typeData.name,
		description: typeData.description ?? '',
		icon: typeData.icon,
		color: typeData.color,
		cost_center: typeData.cost_center ?? '',
		is_active: typeData.is_active,
	};
}

export function mapLessonTypeOptionsToForm(typedOptions: LessonFormOptionRow[]): OptionRowWithKey[] {
	return typedOptions.map((option) => ({
		id: option.id,
		duration_minutes: option.duration_minutes.toString(),
		frequency: option.frequency,
		price_youth: centsToInput(option.price_youth_cents),
		price_adult: centsToInput(option.price_adult_cents),
	}));
}

export function resolveLessonTypeLoadFailure(typeError: unknown, typeData: unknown): boolean {
	return Boolean(typeError) || !typeData;
}
