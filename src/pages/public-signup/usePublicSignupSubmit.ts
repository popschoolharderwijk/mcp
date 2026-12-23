import { type FormEvent, useCallback } from 'react';
import type { OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { supabase } from '@/integrations/supabase/client';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import {
	applyPublicSignupSubmitOutcome,
	executePublicSignupSubmit,
	publicSignupToday,
	type SignupFormFields,
} from '@/lib/signup/publicSignupHelpers';
import type { LessonType, PublicSignupLessonForm, PublicSignupLessonFormOption } from './types';

interface UsePublicSignupSubmitParams {
	selectedType: LessonType | null;
	selectedOffering: PublicSignupLessonForm | null;
	selectedClassId: string | 'waitlist' | null;
	selectedOption: OptionSnapshot | null;
	lessonFormOptions: PublicSignupLessonFormOption[];
	form: SignupFormFields;
	captchaToken: string | null;
	onCaptchaReset: () => void;
	setSubmitting: (submitting: boolean) => void;
	setError: (error: string | null) => void;
	onSuccess: () => void;
}

export function usePublicSignupSubmit({
	selectedType,
	selectedOffering,
	selectedClassId,
	selectedOption,
	lessonFormOptions,
	form,
	captchaToken,
	onCaptchaReset,
	setSubmitting,
	setError,
	onSuccess,
}: UsePublicSignupSubmitParams) {
	return useCallback(
		async (event: FormEvent) => {
			event.preventDefault();
			if (!selectedType || !selectedOffering) return;

			setSubmitting(true);
			setError(null);

			const outcome = await executePublicSignupSubmit({
				lessonTypeId: selectedType.id,
				offering: selectedOffering,
				selectedClassId,
				selectedOption,
				lessonFormOptions,
				optionCount: lessonFormOptions.length,
				form,
				captchaToken,
				onDate: publicSignupToday(),
				invoke: (body) => supabase.functions.invoke('submit-signup-request', { body }),
				getInvokeErrorMessage,
			});

			setSubmitting(false);
			if (outcome.kind !== 'success') {
				onCaptchaReset();
			}
			applyPublicSignupSubmitOutcome(outcome, setError, onSuccess);
		},
		[
			selectedType,
			selectedOffering,
			selectedClassId,
			selectedOption,
			lessonFormOptions,
			form,
			captchaToken,
			onCaptchaReset,
			setSubmitting,
			setError,
			onSuccess,
		],
	);
}
