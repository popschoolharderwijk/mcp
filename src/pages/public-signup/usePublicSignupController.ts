import { useCallback, useEffect, useRef, useState } from 'react';
import { wizardDefaultStartDate } from '@/components/agreements/wizard/wizardDateDefaults';
import type { OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import type { TurnstileWidgetHandle } from '@/components/ui/turnstile-widget';
import { resolveUpdatedOptionTariffSnapshot } from '@/lib/billing/ageTariff';
import { isDatePickerInputValid } from '@/lib/date/datePickerHelpers';
import { dateOfBirthMatchesAudience } from '@/lib/signup/audienceAgeHelpers';
import {
	canAdvancePublicSignupToOverview,
	filterOfferingsForAudience,
	getPublicSignupCatalogSelectionError,
	publicSignupToday,
	type SignupFormFields,
} from '@/lib/signup/publicSignupHelpers';
import { publicSignupHasOfferingStep, publicSignupStepNumber } from './publicSignupStepSwitchHelpers';
import type { LessonType, PublicSignupLessonForm } from './types';
import {
	usePublicSignupJoinableClasses,
	usePublicSignupLessonFormOptions,
	usePublicSignupLessonForms,
	usePublicSignupLessonTypes,
} from './usePublicSignupData';
import { usePublicSignupSubmit } from './usePublicSignupSubmit';

type PublicSignupStepBlock = { kind: 'ok' } | { kind: 'stay' } | { kind: 'error'; message: string; step?: number };

function publicSignupNeedsOffering(
	next: number,
	hasOfferingStep: boolean,
	offeringStep: number,
	selectedOffering: PublicSignupLessonForm | null,
): boolean {
	if (!hasOfferingStep) return false;
	if (next <= offeringStep) return false;
	return !selectedOffering;
}

function resolvePublicSignupStepBlock(params: {
	next: number;
	hasOfferingStep: boolean;
	selectedOffering: PublicSignupLessonForm | null;
	selectedOption: OptionSnapshot | null;
	optionCount: number;
	selectedClassId: string | null;
	form: SignupFormFields;
}): PublicSignupStepBlock {
	const choiceStep = publicSignupStepNumber('choice', params.hasOfferingStep);
	const detailsStep = publicSignupStepNumber('details', params.hasOfferingStep);
	const overviewStep = publicSignupStepNumber('overview', params.hasOfferingStep);
	const offeringStep = publicSignupStepNumber('offering', params.hasOfferingStep);

	if (publicSignupNeedsOffering(params.next, params.hasOfferingStep, offeringStep, params.selectedOffering)) {
		return { kind: 'stay' };
	}
	const catalogBlock = resolvePublicSignupCatalogStepBlock(params, choiceStep);
	if (catalogBlock) return catalogBlock;
	if (params.next < overviewStep) return { kind: 'ok' };
	return resolvePublicSignupOverviewStepBlock(params, choiceStep, detailsStep);
}

function publicSignupCollectingJoinClassDob(offering: PublicSignupLessonForm | null, dateOfBirth: string): boolean {
	if (offering?.signup_policy !== 'join_class') return false;
	return !dateOfBirth.trim();
}

function resolvePublicSignupCatalogStepBlock(
	params: {
		next: number;
		selectedOffering: PublicSignupLessonForm | null;
		selectedOption: OptionSnapshot | null;
		optionCount: number;
		selectedClassId: string | null;
		form: SignupFormFields;
	},
	choiceStep: number,
): PublicSignupStepBlock | null {
	if (params.next <= choiceStep) return null;
	if (publicSignupCollectingJoinClassDob(params.selectedOffering, params.form.date_of_birth)) return null;
	const catalogError = getPublicSignupCatalogSelectionError({
		offering: params.selectedOffering,
		selectedOption: params.selectedOption,
		optionCount: params.optionCount,
		selectedClassId: params.selectedClassId,
		dateOfBirth: params.form.date_of_birth,
		onDate: publicSignupToday(),
	});
	if (!catalogError) return null;
	return { kind: 'error', message: catalogError };
}

function resolvePublicSignupOverviewStepBlock(
	params: {
		selectedOffering: PublicSignupLessonForm | null;
		selectedClassId: string | null;
		form: SignupFormFields;
	},
	choiceStep: number,
	detailsStep: number,
): PublicSignupStepBlock {
	if (!canAdvancePublicSignupToOverview(params.form)) return { kind: 'stay' };
	if (publicSignupOverviewDobInvalid()) return { kind: 'stay' };
	const audienceError = publicSignupAudienceBlock(params.selectedOffering, params.form.date_of_birth, detailsStep);
	if (audienceError) return audienceError;
	return publicSignupJoinClassBlock(params.selectedOffering, params.selectedClassId, choiceStep);
}

function publicSignupOverviewDobInvalid(): boolean {
	if (isDatePickerInputValid('signup-dob')) return false;
	if (isDatePickerInputValid('signup-class-dob')) return false;
	return true;
}

function publicSignupAudienceBlock(
	offering: PublicSignupLessonForm | null,
	dateOfBirth: string,
	detailsStep: number,
): PublicSignupStepBlock | null {
	if (!offering) return null;
	if (dateOfBirthMatchesAudience(dateOfBirth, offering.min_age, offering.max_age, publicSignupToday())) return null;
	return { kind: 'error', message: 'Leeftijd valt buiten deze lesvorm', step: detailsStep };
}

function publicSignupJoinClassBlock(
	offering: PublicSignupLessonForm | null,
	selectedClassId: string | null,
	choiceStep: number,
): PublicSignupStepBlock {
	if (offering?.signup_policy === 'join_class' && !selectedClassId) {
		return { kind: 'error', message: 'Kies een klas of de wachtlijst', step: choiceStep };
	}
	return { kind: 'ok' };
}

type PublicSignupSelectionState = ReturnType<typeof usePublicSignupSelection>;

function autoSelectSinglePublicSignupLessonForm(
	selection: PublicSignupSelectionState,
	allLessonForms: PublicSignupLessonForm[],
	offerings: PublicSignupLessonForm[],
): void {
	if (selection.selectedOffering) return;
	if (allLessonForms.length !== 1) return;
	const visible = offerings.find((offering) => offering.id === allLessonForms[0]?.id);
	if (!visible) return;
	selection.setSelectedOffering(visible);
}

function clearHiddenPublicSignupLessonForm(
	selection: PublicSignupSelectionState,
	dateOfBirth: string,
	hasOfferingStep: boolean,
): void {
	const selected = selection.selectedOffering;
	if (!selected) return;
	const stillVisible = filterOfferingsForAudience([selected], dateOfBirth, publicSignupToday());
	if (stillVisible.length > 0) return;
	selection.setSelectedOffering(null);
	selection.setSelectedClassId(null);
	selection.setSelectedOption(null);
	const fallbackStep = publicSignupAudienceFallbackStep(hasOfferingStep);
	if (selection.step > fallbackStep) selection.setStep(fallbackStep);
}

function publicSignupAudienceFallbackStep(hasOfferingStep: boolean): number {
	if (hasOfferingStep) return publicSignupStepNumber('offering', true);
	return publicSignupStepNumber('choice', false);
}

function refreshPublicSignupOptionTariff(
	selection: PublicSignupSelectionState,
	lessonFormOptions: ReturnType<typeof usePublicSignupLessonFormOptions>,
	dateOfBirth: string,
): void {
	const current = selection.selectedOption;
	if (!current) return;
	const next = resolveUpdatedOptionTariffSnapshot({
		options: lessonFormOptions,
		current,
		dateOfBirth: dateOfBirth || null,
		onDate: wizardDefaultStartDate(),
	});
	if (!next) return;
	selection.setSelectedOption(next);
}

function clearMissingPublicSignupClass(
	selection: PublicSignupSelectionState,
	classesLoading: boolean,
	joinableClasses: Array<{ id: string }>,
): void {
	if (publicSignupClassStillPresent(selection, classesLoading, joinableClasses)) return;
	selection.setSelectedClassId(null);
}

function publicSignupClassStillPresent(
	selection: PublicSignupSelectionState,
	classesLoading: boolean,
	joinableClasses: Array<{ id: string }>,
): boolean {
	if (!selection.selectedClassId) return true;
	if (selection.selectedClassId === 'waitlist') return true;
	if (classesLoading) return true;
	return joinableClasses.some((scheduledClass) => scheduledClass.id === selection.selectedClassId);
}

const EMPTY_FORM: SignupFormFields = {
	first_name: '',
	last_name: '',
	email: '',
	phone_number: '',
	date_of_birth: '',
	parent_name: '',
	parent_email: '',
	parent_phone_number: '',
	notes: '',
};

function usePublicSignupSelection() {
	const [step, setStep] = useState(1);
	const [highestReachedStep, setHighestReachedStep] = useState(1);
	const [selectedType, setSelectedType] = useState<LessonType | null>(null);
	const [selectedOffering, setSelectedOffering] = useState<PublicSignupLessonForm | null>(null);
	const [selectedClassId, setSelectedClassId] = useState<string | 'waitlist' | null>(null);
	const [selectedOption, setSelectedOption] = useState<OptionSnapshot | null>(null);

	const handleSelectType = (lessonType: LessonType) => {
		const typeChanged = selectedType?.id !== lessonType.id;
		setSelectedType(lessonType);
		setSelectedOffering(null);
		setSelectedClassId(null);
		setSelectedOption(null);
		setStep(2);
		setHighestReachedStep(typeChanged ? 2 : (highest) => Math.max(highest, 2));
	};

	const handleSelectOffering = (offering: PublicSignupLessonForm) => {
		const offeringChanged = selectedOffering?.id !== offering.id;
		setSelectedOffering(offering);
		setSelectedClassId(null);
		setSelectedOption(null);
		if (offeringChanged) {
			setHighestReachedStep((highest) => Math.max(highest, 2));
		}
	};

	const handleStepChange = (next: number) => {
		setStep(next);
		setHighestReachedStep((highest) => Math.max(next, highest));
	};

	return {
		step,
		highestReachedStep,
		selectedType,
		selectedOffering,
		selectedClassId,
		selectedOption,
		handleSelectType,
		handleSelectOffering,
		handleStepChange,
		setSelectedClassId,
		setSelectedOption,
		setSelectedOffering,
		setStep,
	};
}

function usePublicSignupFormState() {
	const [form, setForm] = useState(EMPTY_FORM);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [done, setDone] = useState(false);
	const [captchaToken, setCaptchaToken] = useState<string | null>(null);
	const turnstileRef = useRef<TurnstileWidgetHandle | null>(null);

	const onCaptchaReset = useCallback(() => {
		turnstileRef.current?.reset();
		setCaptchaToken(null);
	}, []);

	return {
		form,
		setForm,
		submitting,
		setSubmitting,
		error,
		setError,
		done,
		setDone,
		captchaToken,
		setCaptchaToken,
		turnstileRef,
		onCaptchaReset,
	};
}

export function usePublicSignupController() {
	const { lessonTypes, loading } = usePublicSignupLessonTypes();
	const selection = usePublicSignupSelection();
	const formState = usePublicSignupFormState();
	const {
		offerings,
		allLessonForms,
		loading: offeringsLoading,
	} = usePublicSignupLessonForms(selection.selectedType, formState.form.date_of_birth);
	const hasOfferingStep = publicSignupHasOfferingStep(allLessonForms.length);
	const { joinableClasses, loading: classesLoading } = usePublicSignupJoinableClasses(
		selection.selectedType?.id ?? null,
		selection.selectedOffering,
		formState.form.date_of_birth,
	);
	const lessonFormOptions = usePublicSignupLessonFormOptions(selection.selectedOffering);

	useEffect(() => {
		autoSelectSinglePublicSignupLessonForm(selection, allLessonForms, offerings);
	}, [allLessonForms, offerings, selection]);

	useEffect(() => {
		clearHiddenPublicSignupLessonForm(selection, formState.form.date_of_birth, hasOfferingStep);
	}, [formState.form.date_of_birth, hasOfferingStep, selection]);

	useEffect(() => {
		refreshPublicSignupOptionTariff(selection, lessonFormOptions, formState.form.date_of_birth);
	}, [formState.form.date_of_birth, lessonFormOptions, selection]);

	useEffect(() => {
		clearMissingPublicSignupClass(selection, classesLoading, joinableClasses);
	}, [classesLoading, joinableClasses, selection]);

	const handleStepChange = (next: number) => {
		const blocked = resolvePublicSignupStepBlock({
			next,
			hasOfferingStep,
			selectedOffering: selection.selectedOffering,
			selectedOption: selection.selectedOption,
			optionCount: lessonFormOptions.length,
			selectedClassId: selection.selectedClassId,
			form: formState.form,
		});
		if (blocked.kind === 'stay') return;
		if (blocked.kind === 'error') {
			formState.setError(blocked.message);
			if (blocked.step != null) selection.setStep(blocked.step);
			return;
		}
		formState.setError(null);
		selection.handleStepChange(next);
	};

	const submit = usePublicSignupSubmit({
		selectedType: selection.selectedType,
		selectedOffering: selection.selectedOffering,
		selectedClassId: selection.selectedClassId,
		selectedOption: selection.selectedOption,
		lessonFormOptions,
		form: formState.form,
		captchaToken: formState.captchaToken,
		onCaptchaReset: formState.onCaptchaReset,
		setSubmitting: formState.setSubmitting,
		setError: formState.setError,
		onSuccess: () => formState.setDone(true),
	});

	return {
		loading,
		step: selection.step,
		highestReachedStep: selection.highestReachedStep,
		lessonTypes,
		selectedType: selection.selectedType,
		offerings,
		offeringsLoading,
		selectedOffering: selection.selectedOffering,
		joinableClasses,
		classesLoading,
		selectedClassId: selection.selectedClassId,
		lessonFormOptions,
		selectedOption: selection.selectedOption,
		form: formState.form,
		submitting: formState.submitting,
		error: formState.error,
		done: formState.done,
		captchaToken: formState.captchaToken,
		turnstileRef: formState.turnstileRef,
		setCaptchaToken: formState.setCaptchaToken,
		handleSelectType: selection.handleSelectType,
		handleSelectOffering: selection.handleSelectOffering,
		handleStepChange,
		setSelectedClassId: selection.setSelectedClassId,
		setSelectedOption: selection.setSelectedOption,
		setForm: formState.setForm,
		submit,
		hasOfferingStep,
	};
}
