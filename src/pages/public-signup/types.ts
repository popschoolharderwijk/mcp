import type { FormEvent, MutableRefObject } from 'react';
import type { OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import type { TurnstileWidgetHandle } from '@/components/ui/turnstile-widget';
import type { SignupFormFields } from '@/lib/signup/publicSignupHelpers';
import type {
	LessonFrequency,
	LessonTypeDisplayFields,
	OfferingOptionRow,
	OfferingRow,
} from '@/types/lesson-agreements';

export type LessonType = LessonTypeDisplayFields;

export type PublicSignupOffering = Pick<
	OfferingRow,
	| 'id'
	| 'lesson_type_id'
	| 'name'
	| 'payment_mode'
	| 'min_participants'
	| 'max_participants'
	| 'event_mode'
	| 'empty_class_policy'
	| 'signup_policy'
	| 'min_age'
	| 'max_age'
	| 'is_active'
>;

export interface JoinableClassOption {
	id: string;
	teacher_name: string | null;
	day_of_week: number;
	start_time: string;
	duration_minutes: number;
	frequency: LessonFrequency;
	price_youth_cents: number;
	price_adult_cents: number;
	min_age: number | null;
	max_age: number | null;
	seats_left: number;
	start_date: string;
}

export type PublicSignupOfferingOption = Pick<
	OfferingOptionRow,
	'id' | 'duration_minutes' | 'frequency' | 'price_youth_cents' | 'price_adult_cents'
>;

export interface PublicSignupFlowProps {
	/** 1-based step index; same scale as `Stepper`. */
	step: number;
	highestReachedStep: number;
	loading: boolean;
	hasOfferingStep: boolean;
	selectedType: LessonType | null;
	lessonTypes: LessonType[];
	offerings: PublicSignupOffering[];
	offeringsLoading: boolean;
	selectedOffering: PublicSignupOffering | null;
	joinableClasses: JoinableClassOption[];
	classesLoading: boolean;
	selectedClassId: string | 'waitlist' | null;
	offeringOptions: PublicSignupOfferingOption[];
	selectedOption: OptionSnapshot | null;
	form: SignupFormFields;
	error: string | null;
	submitting: boolean;
	captchaToken: string | null;
	turnstileRef: MutableRefObject<TurnstileWidgetHandle | null>;
	onCaptchaToken: (token: string | null) => void;
	onSelectType: (lessonType: LessonType) => void;
	onSelectOffering: (offering: PublicSignupOffering) => void;
	onSelectClassId: (classId: string | 'waitlist') => void;
	onSelectOption: (option: OptionSnapshot | null) => void;
	onFormChange: (form: SignupFormFields) => void;
	onStepChange: (step: number) => void;
	onSubmit: (event: FormEvent) => void;
}
