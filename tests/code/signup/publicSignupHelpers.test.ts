import { describe, expect, it } from 'bun:test';
import {
	applyPublicSignupSubmitOutcome,
	buildSignupOverviewRows,
	canAdvancePublicSignupToOverview,
	executePublicSignupSubmit,
	formatSignupPriceLabel,
	formatSignupTariffEuros,
	getPublicSignupCatalogSelectionError,
	getPublicSignupFormValidationError,
	mapConfirmSignupPayload,
	resolveSelectedJoinableClass,
	resolveSignupChoiceStepLabel,
	SIGNUP_CONFIRM_LINK_INVALID,
} from '../../../src/lib/signup/publicSignupHelpers';

const baseForm = {
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	phone_number: '0612345678',
	date_of_birth: '2010-05-01',
	parent_name: '',
	parent_email: '',
	parent_phone_number: '',
	notes: 'Voorkeur maandag',
};

const staffOffering = {
	id: 'off-1',
	signup_policy: 'staff_assigned' as const,
	payment_mode: 'subscription' as const,
	min_age: null,
	max_age: null,
};

const joinOffering = {
	id: 'off-2',
	signup_policy: 'join_class' as const,
	payment_mode: 'one_off' as const,
	min_age: null,
	max_age: null,
};

describe('resolveSignupChoiceStepLabel', () => {
	it('uses class wording for join-class offerings and frequency wording otherwise', () => {
		expect(resolveSignupChoiceStepLabel('join_class')).toBe('Kies klas');
		expect(resolveSignupChoiceStepLabel('staff_assigned')).toBe('Hoe vaak?');
		expect(resolveSignupChoiceStepLabel(undefined)).toBe('Hoe vaak?');
	});
});

describe('resolveSelectedJoinableClass', () => {
	const classes = [
		{ id: 'cls-1', name: 'Maandag' },
		{ id: 'cls-2', name: 'Dinsdag' },
	];

	it('returns null for waitlist, unset, or unknown ids', () => {
		expect(resolveSelectedJoinableClass(classes, null)).toBeNull();
		expect(resolveSelectedJoinableClass(classes, 'waitlist')).toBeNull();
		expect(resolveSelectedJoinableClass(classes, 'missing')).toBeNull();
	});

	it('returns the matching class when selected', () => {
		expect(resolveSelectedJoinableClass(classes, 'cls-2')).toEqual({ id: 'cls-2', name: 'Dinsdag' });
	});
});

describe('buildSignupOverviewRows', () => {
	it('includes offering, option, and personal fields for staff-assigned signup', () => {
		expect(
			buildSignupOverviewRows({
				lessonTypeName: 'Gitaar',
				lessonFormName: 'Privé',
				signupPolicy: 'staff_assigned',
				paymentMode: 'subscription',
				isWaitlist: false,
				scheduledClass: null,
				option: { duration_minutes: 30, frequency: 'weekly', price_euros: 25 },
				form: baseForm,
				onDate: '2026-09-01',
			}),
		).toEqual([
			{ label: 'Lestype', value: 'Gitaar' },
			{ label: 'Lesvorm', value: 'Privé' },
			{ label: 'Lesoptie', value: '30 min · Wekelijks · €25.00 per les' },
			{ label: 'Naam', value: 'Anna Bakker' },
			{ label: 'E-mail', value: 'anna@example.com' },
			{ label: 'Telefoon', value: '0612345678' },
			{ label: 'Geboortedatum', value: '01-05-2010' },
			{ label: 'Opmerkingen', value: 'Voorkeur maandag' },
		]);
	});

	it('shows waitlist for join-class signup without a selected class', () => {
		expect(
			buildSignupOverviewRows({
				lessonTypeName: 'Band',
				lessonFormName: 'Bandcoaching',
				signupPolicy: 'join_class',
				paymentMode: 'subscription',
				isWaitlist: true,
				scheduledClass: null,
				option: null,
				form: { ...baseForm, phone_number: '', notes: '' },
				onDate: '2026-09-01',
			}),
		).toEqual([
			{ label: 'Lestype', value: 'Band' },
			{ label: 'Lesvorm', value: 'Bandcoaching' },
			{ label: 'Klas', value: 'Wachtlijst' },
			{ label: 'Naam', value: 'Anna Bakker' },
			{ label: 'E-mail', value: 'anna@example.com' },
			{ label: 'Geboortedatum', value: '01-05-2010' },
		]);
	});
});

describe('getPublicSignupFormValidationError', () => {
	it('allows empty optional phones', () => {
		expect(getPublicSignupFormValidationError(baseForm)).toBeNull();
		expect(
			getPublicSignupFormValidationError({
				...baseForm,
				phone_number: '',
				parent_phone_number: '',
			}),
		).toBeNull();
	});

	it('rejects missing date of birth', () => {
		expect(getPublicSignupFormValidationError({ ...baseForm, date_of_birth: '' })).toBe(
			'Geboortedatum is verplicht',
		);
	});

	it('allows overview when committed form fields are valid', () => {
		expect(canAdvancePublicSignupToOverview(baseForm)).toBe(true);
		expect(canAdvancePublicSignupToOverview({ ...baseForm, date_of_birth: '' })).toBe(false);
	});

	it('rejects incomplete student or parent phone numbers', () => {
		expect(getPublicSignupFormValidationError({ ...baseForm, phone_number: '061234567' })).toBe(
			'Telefoonnummer moet 10 cijfers bevatten',
		);
		expect(getPublicSignupFormValidationError({ ...baseForm, parent_phone_number: '0612' })).toBe(
			'Ouder telefoonnummer moet 10 cijfers bevatten',
		);
	});
});

describe('getPublicSignupCatalogSelectionError', () => {
	it('requires an option for staff-assigned offerings', () => {
		expect(
			getPublicSignupCatalogSelectionError({
				offering: staffOffering,
				selectedOption: null,
				optionCount: 2,
				selectedClassId: null,
				dateOfBirth: baseForm.date_of_birth,
				onDate: '2026-09-01',
			}),
		).toBe('Kies een lesoptie');
	});

	it('requires a class or waitlist for join-class offerings', () => {
		expect(
			getPublicSignupCatalogSelectionError({
				offering: joinOffering,
				selectedOption: null,
				optionCount: 2,
				selectedClassId: null,
				dateOfBirth: baseForm.date_of_birth,
				onDate: '2026-09-01',
			}),
		).toBe('Kies een klas of de wachtlijst');
	});
});

describe('formatSignupTariffEuros and formatSignupPriceLabel', () => {
	it('picks the youth tariff for a student under 21', () => {
		expect(formatSignupTariffEuros(2018, 2442, '2010-05-01', '2026-09-01')).toBe(20.18);
	});

	it('labels one-off series prices separately from per-lesson prices', () => {
		expect(formatSignupPriceLabel(20.18, 'subscription')).toBe('€20.18 per les');
		expect(formatSignupPriceLabel(161.44, 'one_off')).toBe('€161.44 voor de serie');
	});
});

describe('executePublicSignupSubmit', () => {
	it('blocks invoke when phone validation fails', async () => {
		let invoked = false;
		const outcome = await executePublicSignupSubmit({
			lessonTypeId: 'lt-1',
			offering: staffOffering,
			selectedClassId: null,
			selectedOption: { duration_minutes: 45, frequency: 'weekly', price_euros: 25 },
			lessonFormOptions: [{ id: 'opt-1', duration_minutes: 45, frequency: 'weekly' }],
			optionCount: 1,
			form: { ...baseForm, phone_number: '06' },
			captchaToken: 'token',
			onDate: '2026-09-01',
			invoke: async () => {
				invoked = true;
				return { data: { success: true }, error: null };
			},
			getInvokeErrorMessage: async () => 'invoke failed',
		});
		expect(outcome).toEqual({
			kind: 'response-error',
			message: 'Telefoonnummer moet 10 cijfers bevatten',
		});
		expect(invoked).toBe(false);
	});

	it('returns success when invoke succeeds', async () => {
		const outcome = await executePublicSignupSubmit({
			lessonTypeId: 'lt-1',
			offering: staffOffering,
			selectedClassId: null,
			selectedOption: { duration_minutes: 45, frequency: 'weekly', price_euros: 25 },
			lessonFormOptions: [{ id: 'opt-1', duration_minutes: 45, frequency: 'weekly' }],
			optionCount: 1,
			form: baseForm,
			captchaToken: 'token',
			onDate: '2026-09-01',
			invoke: async () => ({ data: { success: true }, error: null }),
			getInvokeErrorMessage: async () => 'invoke failed',
		});
		expect(outcome).toEqual({ kind: 'success' });
	});

	it('returns invoke-error when invoke fails', async () => {
		const outcome = await executePublicSignupSubmit({
			lessonTypeId: 'lt-1',
			offering: staffOffering,
			selectedClassId: null,
			selectedOption: { duration_minutes: 45, frequency: 'weekly', price_euros: 25 },
			lessonFormOptions: [{ id: 'opt-1', duration_minutes: 45, frequency: 'weekly' }],
			optionCount: 1,
			form: baseForm,
			captchaToken: 'token',
			onDate: '2026-09-01',
			invoke: async () => ({ data: null, error: { message: 'network' } }),
			getInvokeErrorMessage: async () => 'network error',
		});
		expect(outcome).toEqual({ kind: 'invoke-error', message: 'network error' });
	});

	it('returns response-error when response contains error', async () => {
		const outcome = await executePublicSignupSubmit({
			lessonTypeId: 'lt-1',
			offering: staffOffering,
			selectedClassId: null,
			selectedOption: { duration_minutes: 45, frequency: 'weekly', price_euros: 25 },
			lessonFormOptions: [{ id: 'opt-1', duration_minutes: 45, frequency: 'weekly' }],
			optionCount: 1,
			form: baseForm,
			captchaToken: 'token',
			onDate: '2026-09-01',
			invoke: async () => ({ data: { error: 'duplicate email' }, error: null }),
			getInvokeErrorMessage: async () => 'invoke failed',
		});
		expect(outcome).toEqual({ kind: 'response-error', message: 'duplicate email' });
	});

	it('builds a join-class payload with scheduled_class_id', async () => {
		const invokedBodies: unknown[] = [];
		await executePublicSignupSubmit({
			lessonTypeId: 'lt-1',
			offering: joinOffering,
			selectedClassId: 'cls-1',
			selectedOption: null,
			lessonFormOptions: [],
			optionCount: 0,
			form: baseForm,
			captchaToken: 'token',
			onDate: '2026-09-01',
			invoke: async (body) => {
				invokedBodies.push(body);
				return { data: { success: true }, error: null };
			},
			getInvokeErrorMessage: async () => 'invoke failed',
		});
		expect(invokedBodies).toEqual([
			{
				lesson_type_id: 'lt-1',
				lesson_form_id: 'off-2',
				lesson_form_option_id: null,
				scheduled_class_id: 'cls-1',
				...baseForm,
				captchaToken: 'token',
			},
		]);
	});

	it('resolves offering option id for staff-assigned offerings', async () => {
		const invokedBodies: unknown[] = [];
		await executePublicSignupSubmit({
			lessonTypeId: 'lt-1',
			offering: staffOffering,
			selectedClassId: null,
			selectedOption: {
				duration_minutes: 45,
				frequency: 'weekly',
				price_euros: 25,
			},
			lessonFormOptions: [
				{
					id: 'opt-1',
					duration_minutes: 45,
					frequency: 'weekly',
				},
			],
			optionCount: 1,
			form: baseForm,
			captchaToken: 'token',
			onDate: '2026-09-01',
			invoke: async (body) => {
				invokedBodies.push(body);
				return { data: { success: true }, error: null };
			},
			getInvokeErrorMessage: async () => 'invoke failed',
		});
		expect(invokedBodies).toEqual([
			{
				lesson_type_id: 'lt-1',
				lesson_form_id: 'off-1',
				lesson_form_option_id: 'opt-1',
				scheduled_class_id: null,
				...baseForm,
				captchaToken: 'token',
			},
		]);
	});
});

describe('applyPublicSignupSubmitOutcome', () => {
	it('sets invoke error message', () => {
		let error = null as string | null;
		let succeeded = false;
		applyPublicSignupSubmitOutcome(
			{ kind: 'invoke-error', message: 'network' },
			(value: string | null) => {
				error = value;
			},
			() => {
				succeeded = true;
			},
		);
		expect(error).toBe('network');
		expect(succeeded).toBe(false);
	});

	it('calls onSuccess for success outcome', () => {
		let succeeded = false;
		applyPublicSignupSubmitOutcome(
			{ kind: 'success' },
			() => {},
			() => {
				succeeded = true;
			},
		);
		expect(succeeded).toBe(true);
	});
});

describe('mapConfirmSignupPayload', () => {
	it('maps API error strings and non-ok payloads to invalid-link errors', () => {
		expect(mapConfirmSignupPayload(null)).toEqual({
			kind: 'error',
			message: SIGNUP_CONFIRM_LINK_INVALID,
		});
		expect(mapConfirmSignupPayload({ error: 'Token verlopen' })).toEqual({
			kind: 'error',
			message: 'Token verlopen',
		});
		expect(mapConfirmSignupPayload({ ok: false })).toEqual({
			kind: 'error',
			message: SIGNUP_CONFIRM_LINK_INVALID,
		});
	});

	it('treats missing mail_sent as success with mail, and false as warning payload', () => {
		expect(mapConfirmSignupPayload({ ok: true })).toEqual({
			kind: 'success',
			mailSent: true,
			message: undefined,
		});
		expect(mapConfirmSignupPayload({ ok: true, mail_sent: false, message: 'Mail faalde' })).toEqual({
			kind: 'success',
			mailSent: false,
			message: 'Mail faalde',
		});
	});
});
