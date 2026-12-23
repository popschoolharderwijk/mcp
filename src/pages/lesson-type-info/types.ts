import { DEFAULT_DURATION_MINUTES } from '@/pages/lesson-type-info/constants';
import type {
	EmptyClassPolicy,
	LessonFormEventMode,
	LessonFormOptionFormRow,
	LessonFormPaymentMode,
	LessonFormSignupPolicy,
	LessonFrequency,
} from '@/types/lesson-agreements';

export type OptionRowWithKey = LessonFormOptionFormRow & { _newId?: string };

export interface OptionModalFormState {
	duration_minutes: string;
	frequency: LessonFrequency;
	price_youth: string;
	price_adult: string;
}

export const emptyOptionModalForm: OptionModalFormState = {
	duration_minutes: '',
	frequency: 'weekly',
	price_youth: '',
	price_adult: '',
};

export type OfferingFormState = {
	name: string;
	payment_mode: LessonFormPaymentMode;
	min_participants: string;
	max_participants: string;
	event_mode: LessonFormEventMode;
	series_lesson_count: string;
	empty_class_policy: EmptyClassPolicy;
	signup_policy: LessonFormSignupPolicy;
	min_age: string;
	max_age: string;
	is_active: boolean;
};

export const emptyOfferingForm: OfferingFormState = {
	name: '',
	payment_mode: 'subscription',
	min_participants: '1',
	max_participants: '1',
	event_mode: 'recurring',
	series_lesson_count: '',
	empty_class_policy: 'close',
	signup_policy: 'staff_assigned',
	min_age: '',
	max_age: '',
	is_active: true,
};

export function createNewOptionRow(newId: string): OptionRowWithKey {
	return {
		_newId: newId,
		duration_minutes: String(DEFAULT_DURATION_MINUTES),
		frequency: 'weekly',
		price_youth: '',
		price_adult: '',
	};
}
