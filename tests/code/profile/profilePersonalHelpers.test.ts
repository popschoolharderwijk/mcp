import { describe, expect, it } from 'bun:test';
import {
	buildProfilePersonalUpdateFields,
	getProfilePersonalValidationError,
	hasProfilePersonalFormChanges,
	nextProfilePersonalBaselineAfterSave,
	profilePersonalFormFromFields,
	profilePersonalValueKey,
	resolveProfilePersonalBootstrap,
	resolveProfilePersonalSaveError,
} from '../../../src/lib/profile/profilePersonalHelpers';

describe('getProfilePersonalValidationError', () => {
	it('requires names and validates phone when present', () => {
		expect(
			getProfilePersonalValidationError({
				first_name: '',
				last_name: 'Jansen',
				email: 'a@b.nl',
				phone_number: '',
				date_of_birth: null,
			}),
		).toBe('Voornaam is verplicht');
		expect(
			getProfilePersonalValidationError({
				first_name: 'Jan',
				last_name: 'Jansen',
				email: 'a@b.nl',
				phone_number: '061234567',
				date_of_birth: null,
			}),
		).toBe('Telefoonnummer moet 10 cijfers bevatten');
		expect(
			getProfilePersonalValidationError({
				first_name: 'Jan',
				last_name: 'Jansen',
				email: 'a@b.nl',
				phone_number: '0612345678',
				date_of_birth: null,
			}),
		).toBeNull();
	});
});

describe('profile personal form mapping', () => {
	it('normalizes fields and detects dirty state after trim', () => {
		const form = profilePersonalFormFromFields({
			first_name: ' Jan ',
			last_name: ' Jansen ',
			email: ' a@b.nl ',
			phone_number: ' 0612345678 ',
			date_of_birth: '2000-01-01',
			avatar_url: null,
		});
		expect(form.first_name).toBe('Jan');
		expect(form.last_name).toBe('Jansen');
		expect(buildProfilePersonalUpdateFields(form)).toEqual({
			first_name: 'Jan',
			last_name: 'Jansen',
			phone_number: '0612345678',
			date_of_birth: '2000-01-01',
		});
		expect(buildProfilePersonalUpdateFields(form, { includeDateOfBirth: false })).toEqual({
			first_name: 'Jan',
			last_name: 'Jansen',
			phone_number: '0612345678',
		});
		expect(hasProfilePersonalFormChanges(form, { ...form, first_name: 'Jan' })).toBe(false);
		expect(hasProfilePersonalFormChanges(form, { ...form, first_name: 'Piet' })).toBe(true);
		expect(
			hasProfilePersonalFormChanges(
				form,
				{ ...form, date_of_birth: '1999-01-01' },
				{ includeDateOfBirth: false },
			),
		).toBe(false);
	});
});

describe('resolveProfilePersonalSaveError', () => {
	const validForm = {
		first_name: 'Jan',
		last_name: 'Jansen',
		email: 'a@b.nl',
		phone_number: '0612345678',
		date_of_birth: '2000-01-01',
	};

	it('blocks unsynced date-of-birth drafts only when DOB is editable', () => {
		expect(
			resolveProfilePersonalSaveError({
				form: validForm,
				canEditDateOfBirth: true,
				dateOfBirthDraftSynced: false,
			}),
		).toBe('Geboortedatum is ongeldig');
		expect(
			resolveProfilePersonalSaveError({
				form: validForm,
				canEditDateOfBirth: false,
				dateOfBirthDraftSynced: false,
			}),
		).toBeNull();
	});
});

describe('nextProfilePersonalBaselineAfterSave', () => {
	it('keeps locked date of birth from the previous baseline', () => {
		const form = {
			first_name: 'Jan',
			last_name: 'Jansen',
			email: 'a@b.nl',
			phone_number: '0612345678',
			date_of_birth: '2010-01-01',
		};
		const baseline = { ...form, date_of_birth: '2000-01-01' };
		expect(nextProfilePersonalBaselineAfterSave(form, baseline, false).date_of_birth).toBe('2000-01-01');
		expect(nextProfilePersonalBaselineAfterSave(form, baseline, true).date_of_birth).toBe('2010-01-01');
	});
});

describe('profile personal section bootstrap', () => {
	it('treats missing initial personal as loading empty form', () => {
		expect(profilePersonalValueKey(null)).toBeNull();
		expect(resolveProfilePersonalBootstrap(null)).toEqual({
			hasInitial: false,
			form: {
				first_name: '',
				last_name: '',
				email: '',
				phone_number: '',
				date_of_birth: null,
			},
			avatarUrl: null,
			loading: true,
		});
		expect(resolveProfilePersonalBootstrap({ first_name: 'Jan', last_name: 'Jansen' }).loading).toBe(false);
	});
});
