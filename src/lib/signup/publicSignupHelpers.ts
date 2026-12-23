import type { OptionSnapshot } from '@/components/lesson-type-options/LessonTypeOptionSelect';
import { pickAgeTariff, pickPriceCents } from '@/lib/billing/ageTariff';
import { formatDateToDb, formatDbDateToUi, now } from '@/lib/date/date-format';
import { getDayNameFromDbIndex } from '@/lib/date/day-index';
import { getFrequencyLabel } from '@/lib/frequencies';
import { isValidNlPhone } from '@/lib/profile/phoneHelpers';
import { dateOfBirthMatchesAudience, formatAudienceAgeRange } from '@/lib/signup/audienceAgeHelpers';
import { formatTime } from '@/lib/time/time-format';
import type { LessonFormPaymentMode, LessonFormSignupPolicy, LessonFrequency } from '@/types/lesson-agreements';

export function publicSignupToday(): string {
	return formatDateToDb(now());
}

export function filterOfferingsForAudience<T extends { min_age: number | null; max_age: number | null }>(
	offerings: readonly T[],
	dateOfBirth: string,
	onDate: string,
): T[] {
	if (!dateOfBirth.trim()) return [...offerings];
	return offerings.filter((offering) =>
		dateOfBirthMatchesAudience(dateOfBirth, offering.min_age, offering.max_age, onDate),
	);
}

/** Class row for the overview step; waitlist / unset → null. */
export function resolveSelectedJoinableClass<T extends { id: string }>(
	classes: readonly T[],
	selectedClassId: string | 'waitlist' | null,
): T | null {
	if (!selectedClassId || selectedClassId === 'waitlist') return null;
	return classes.find((scheduledClass) => scheduledClass.id === selectedClassId) ?? null;
}

interface LessonFormOptionMatch {
	id: string;
	duration_minutes: number;
	frequency: string;
}

export interface SignupFormFields {
	first_name: string;
	last_name: string;
	email: string;
	phone_number: string;
	date_of_birth: string;
	parent_name: string;
	parent_email: string;
	parent_phone_number: string;
	notes: string;
}

interface SignupOfferingSelection {
	id: string;
	signup_policy: LessonFormSignupPolicy;
	payment_mode: LessonFormPaymentMode;
	min_age: number | null;
	max_age: number | null;
}

function resolveLessonFormOptionId(
	lessonFormOptions: LessonFormOptionMatch[],
	selectedOption: OptionSnapshot | null,
): string | null {
	if (!selectedOption) return null;
	if (selectedOption.id) return selectedOption.id;
	const match = lessonFormOptions.find(
		(option) =>
			option.duration_minutes === selectedOption.duration_minutes &&
			option.frequency === selectedOption.frequency,
	);
	return match?.id ?? null;
}

function resolveScheduledClassId(
	signupPolicy: LessonFormSignupPolicy | null,
	selectedClassId: string | 'waitlist' | null,
): string | null {
	if (signupPolicy !== 'join_class') return null;
	if (selectedClassId === 'waitlist' || selectedClassId === null) return null;
	return selectedClassId;
}

function buildSignupRequestBody(
	lessonTypeId: string,
	lessonFormId: string,
	form: SignupFormFields,
	scheduledClassId: string | null,
	optionId: string | null,
	captchaToken: string,
) {
	return {
		lesson_type_id: lessonTypeId,
		lesson_form_id: lessonFormId,
		lesson_form_option_id: optionId,
		scheduled_class_id: scheduledClassId,
		...form,
		captchaToken,
	};
}

function parseSignupResponseError(data: unknown): string | null {
	if (!data || typeof data !== 'object') return null;
	const error = (data as { error?: unknown }).error;
	return typeof error === 'string' ? error : null;
}

function resolvePublicSignupSubmitPayload(params: {
	lessonTypeId: string;
	offering: SignupOfferingSelection;
	selectedClassId: string | 'waitlist' | null;
	selectedOption: OptionSnapshot | null;
	lessonFormOptions: LessonFormOptionMatch[];
	form: SignupFormFields;
	captchaToken: string;
}) {
	const scheduledClassId = resolveScheduledClassId(params.offering.signup_policy, params.selectedClassId);
	const optionId =
		params.offering.signup_policy === 'join_class'
			? null
			: resolveLessonFormOptionId(params.lessonFormOptions, params.selectedOption);
	return buildSignupRequestBody(
		params.lessonTypeId,
		params.offering.id,
		params.form,
		scheduledClassId,
		optionId,
		params.captchaToken,
	);
}

export function resolvePublicSignupConfirmRecipientEmail(form: SignupFormFields): string {
	const parent = form.parent_email.trim();
	if (parent.length > 0) return parent;
	return form.email.trim();
}

export const SIGNUP_CONFIRM_LINK_INVALID = 'Ongeldige of al gebruikte bevestigingslink.';

export type SignupConfirmViewState =
	{ kind: 'error'; message: string } | { kind: 'success'; mailSent: boolean; message?: string };

/** Map confirm-signup-request JSON to UI state (invoke errors handled by caller). */
export function mapConfirmSignupPayload(data: unknown): SignupConfirmViewState {
	if (!data || typeof data !== 'object') {
		return { kind: 'error', message: SIGNUP_CONFIRM_LINK_INVALID };
	}
	const payload = data as { ok?: boolean; mail_sent?: boolean; message?: string; error?: string };
	if (typeof payload.error === 'string') {
		return { kind: 'error', message: payload.error };
	}
	if (payload.ok !== true) {
		return { kind: 'error', message: SIGNUP_CONFIRM_LINK_INVALID };
	}
	return {
		kind: 'success',
		mailSent: payload.mail_sent !== false,
		message: typeof payload.message === 'string' ? payload.message : undefined,
	};
}

type PublicSignupSubmitOutcome =
	{ kind: 'invoke-error'; message: string } | { kind: 'response-error'; message: string } | { kind: 'success' };

/** Null when required fields and optional phones are valid. */
export function getPublicSignupFormValidationError(form: SignupFormFields): string | null {
	if (!form.date_of_birth.trim()) {
		return 'Geboortedatum is verplicht';
	}
	if (form.phone_number && !isValidNlPhone(form.phone_number)) {
		return 'Telefoonnummer moet 10 cijfers bevatten';
	}
	if (form.parent_phone_number && !isValidNlPhone(form.parent_phone_number)) {
		return 'Ouder telefoonnummer moet 10 cijfers bevatten';
	}
	return null;
}

/** True when committed details fields are valid for the overview step. */
export function canAdvancePublicSignupToOverview(form: SignupFormFields): boolean {
	return getPublicSignupFormValidationError(form) === null;
}

export function getPublicSignupCatalogSelectionError(input: {
	offering: {
		signup_policy: LessonFormSignupPolicy;
		min_age: number | null;
		max_age: number | null;
	} | null;
	selectedOption: OptionSnapshot | null;
	optionCount: number;
	selectedClassId: string | 'waitlist' | null;
	dateOfBirth: string;
	onDate: string;
}): string | null {
	if (!input.offering) return 'Kies een lesvorm';
	if (
		input.dateOfBirth.trim() &&
		!dateOfBirthMatchesAudience(input.dateOfBirth, input.offering.min_age, input.offering.max_age, input.onDate)
	) {
		return 'Leeftijd valt buiten deze lesvorm';
	}
	if (input.offering.signup_policy === 'staff_assigned') {
		if (!input.selectedOption) return 'Kies een lesoptie';
		return null;
	}
	if (!input.selectedClassId) return 'Kies een klas of de wachtlijst';
	return null;
}

export async function executePublicSignupSubmit(params: {
	lessonTypeId: string | null;
	offering: SignupOfferingSelection | null;
	selectedClassId: string | 'waitlist' | null;
	selectedOption: OptionSnapshot | null;
	lessonFormOptions: LessonFormOptionMatch[];
	optionCount: number;
	form: SignupFormFields;
	captchaToken: string | null;
	onDate: string;
	invoke: (body: ReturnType<typeof buildSignupRequestBody>) => Promise<{
		data: unknown;
		error: { message?: string } | null;
	}>;
	getInvokeErrorMessage: (error: unknown, options: { fallback: string }) => Promise<string>;
}): Promise<PublicSignupSubmitOutcome> {
	const validationError = getPublicSignupFormValidationError(params.form);
	if (validationError) return { kind: 'response-error', message: validationError };
	if (!params.lessonTypeId || !params.offering) {
		return { kind: 'response-error', message: 'Kies een lestype en lesvorm' };
	}
	const catalogError = getPublicSignupCatalogSelectionError({
		offering: params.offering,
		selectedOption: params.selectedOption,
		optionCount: params.optionCount,
		selectedClassId: params.selectedClassId,
		dateOfBirth: params.form.date_of_birth,
		onDate: params.onDate,
	});
	if (catalogError) return { kind: 'response-error', message: catalogError };
	if (!params.captchaToken) {
		return { kind: 'response-error', message: 'Bevestig dat je geen robot bent en probeer opnieuw.' };
	}

	const body = resolvePublicSignupSubmitPayload({
		lessonTypeId: params.lessonTypeId,
		offering: params.offering,
		selectedClassId: params.selectedClassId,
		selectedOption: params.selectedOption,
		lessonFormOptions: params.lessonFormOptions,
		form: params.form,
		captchaToken: params.captchaToken,
	});

	const { data, error } = await params.invoke(body);
	if (error) {
		const message = await params.getInvokeErrorMessage(error, { fallback: 'Er ging iets mis' });
		return { kind: 'invoke-error', message };
	}

	const responseError = parseSignupResponseError(data);
	if (responseError) return { kind: 'response-error', message: responseError };

	return { kind: 'success' };
}

export function applyPublicSignupSubmitOutcome(
	outcome: PublicSignupSubmitOutcome,
	setError: (error: string | null) => void,
	onSuccess: () => void,
): void {
	if (outcome.kind === 'invoke-error') {
		setError(outcome.message);
		return;
	}
	if (outcome.kind === 'response-error') {
		setError(outcome.message);
		return;
	}
	onSuccess();
}

/** Stepper label for the catalog choice step. */
export function resolveSignupChoiceStepLabel(signupPolicy: LessonFormSignupPolicy | null | undefined): string {
	if (signupPolicy === 'join_class') return 'Kies klas';
	return 'Hoe vaak?';
}

interface SignupOverviewRow {
	label: string;
	value: string;
}

function pushIfPresent(rows: SignupOverviewRow[], label: string, value: string | null | undefined): void {
	const trimmed = value?.trim();
	if (!trimmed) return;
	rows.push({ label, value: trimmed });
}

export function formatSignupTariffEuros(
	priceYouthCents: number,
	priceAdultCents: number,
	dateOfBirth: string | null | undefined,
	onDate: string,
): number {
	const tariff = pickAgeTariff(dateOfBirth, onDate);
	const cents = pickPriceCents({ price_youth_cents: priceYouthCents, price_adult_cents: priceAdultCents }, tariff);
	return (cents ?? priceAdultCents) / 100;
}

export function formatSignupPriceLabel(priceEuros: number, paymentMode: LessonFormPaymentMode): string {
	const amount = `€${priceEuros.toFixed(2)}`;
	if (paymentMode === 'one_off') return `${amount} voor de serie`;
	return `${amount} per les`;
}

function formatSignupOptionLine(option: OptionSnapshot, paymentMode: LessonFormPaymentMode): string {
	const freq = getFrequencyLabel(option.frequency);
	return `${option.duration_minutes} min · ${freq} · ${formatSignupPriceLabel(option.price_euros, paymentMode)}`;
}

function formatSignupClassLine(
	scheduledClass: {
		day_of_week: number;
		start_time: string;
		duration_minutes: number;
		frequency: LessonFrequency;
		price_youth_cents: number;
		price_adult_cents: number;
		teacher_name: string | null;
		min_age: number | null;
		max_age: number | null;
		seats_left: number;
	},
	paymentMode: LessonFormPaymentMode,
	dateOfBirth: string,
	onDate: string,
): string {
	const day = getDayNameFromDbIndex(scheduledClass.day_of_week);
	const freq = getFrequencyLabel(scheduledClass.frequency);
	const price = formatSignupPriceLabel(
		formatSignupTariffEuros(
			scheduledClass.price_youth_cents,
			scheduledClass.price_adult_cents,
			dateOfBirth,
			onDate,
		),
		paymentMode,
	);
	const teacher = scheduledClass.teacher_name ? ` · Docent: ${scheduledClass.teacher_name}` : '';
	const age = formatAudienceAgeRange(scheduledClass.min_age, scheduledClass.max_age);
	const agePart = age ? ` · ${age}` : '';
	return `${day} ${formatTime(scheduledClass.start_time)} · ${scheduledClass.duration_minutes} min · ${freq} · ${price} · ${scheduledClass.seats_left} plekken vrij${teacher}${agePart}`;
}

/** Flat label/value rows for the public signup review step. */
export function buildSignupOverviewRows(input: {
	lessonTypeName: string;
	lessonFormName: string;
	signupPolicy: LessonFormSignupPolicy;
	paymentMode: LessonFormPaymentMode;
	isWaitlist: boolean;
	scheduledClass: {
		day_of_week: number;
		start_time: string;
		duration_minutes: number;
		frequency: LessonFrequency;
		price_youth_cents: number;
		price_adult_cents: number;
		teacher_name: string | null;
		min_age: number | null;
		max_age: number | null;
		seats_left: number;
	} | null;
	option: OptionSnapshot | null;
	form: SignupFormFields;
	onDate: string;
}): SignupOverviewRow[] {
	const rows: SignupOverviewRow[] = [
		{ label: 'Lestype', value: input.lessonTypeName },
		{ label: 'Lesvorm', value: input.lessonFormName },
	];

	if (input.signupPolicy === 'join_class') {
		let classValue = 'Nog geen klas gekozen';
		if (input.isWaitlist) classValue = 'Wachtlijst';
		else if (input.scheduledClass) {
			classValue = formatSignupClassLine(
				input.scheduledClass,
				input.paymentMode,
				input.form.date_of_birth,
				input.onDate,
			);
		}
		rows.push({ label: 'Klas', value: classValue });
	} else if (input.option) {
		rows.push({ label: 'Lesoptie', value: formatSignupOptionLine(input.option, input.paymentMode) });
	}

	rows.push({
		label: 'Naam',
		value: `${input.form.first_name} ${input.form.last_name}`.trim(),
	});
	rows.push({ label: 'E-mail', value: input.form.email });
	pushIfPresent(rows, 'Telefoon', input.form.phone_number);
	rows.push({ label: 'Geboortedatum', value: formatDbDateToUi(input.form.date_of_birth) });
	pushIfPresent(rows, 'Ouder/verzorger', input.form.parent_name);
	pushIfPresent(rows, 'E-mail ouder', input.form.parent_email);
	pushIfPresent(rows, 'Telefoon ouder', input.form.parent_phone_number);
	pushIfPresent(rows, 'Opmerkingen', input.form.notes);
	return rows;
}
