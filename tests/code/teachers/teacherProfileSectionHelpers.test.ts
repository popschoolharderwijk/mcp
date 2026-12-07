import { describe, expect, it } from 'bun:test';
import {
	applyTeacherProfileInitials,
	buildTeacherProfileNameUpdate,
	buildTeacherProfileUpdate,
	canSaveTeacherProfile,
	canSubmitTeacherProfileForm,
	createTeacherProfileFormState,
	hasTeacherProfileFormChanges,
	isTeacherProfileCocValid,
	mapLoadedTeacherProfile,
	shouldFetchTeacherProfile,
	shouldStartProfileLoading,
} from '../../../src/lib/teachers/teacherProfileSectionHelpers';

describe('shouldStartProfileLoading', () => {
	it('returns true when no initial profile data exists', () => {
		expect(shouldStartProfileLoading({})).toBe(true);
	});

	it('returns false when initial first name exists', () => {
		expect(shouldStartProfileLoading({ initialFirstName: 'Jan' })).toBe(false);
	});
});

describe('shouldFetchTeacherProfile', () => {
	it('returns false when initial data is already provided', () => {
		expect(shouldFetchTeacherProfile({ initialBio: 'Bio' }, 'teacher-1', 'user-1')).toBe(false);
	});

	it('returns true when ids exist and no initial data is provided', () => {
		expect(shouldFetchTeacherProfile({}, 'teacher-1', 'user-1')).toBe(true);
	});
});

describe('mapLoadedTeacherProfile', () => {
	it('maps teacher and profile fields and marks VOG present when date exists', () => {
		expect(
			mapLoadedTeacherProfile(
				{ bio: 'Docent bio', coc_issued_on: '2023-12-06' },
				{
					first_name: 'Jan',
					last_name: 'Docent',
					email: 'jan@example.com',
					phone_number: '0612345678',
					date_of_birth: '1990-05-05',
				},
			),
		).toEqual({
			bio: 'Docent bio',
			cocIssuedOn: '2023-12-06',
			hasCoc: true,
			firstName: 'Jan',
			lastName: 'Docent',
			email: 'jan@example.com',
			phoneNumber: '0612345678',
			dateOfBirth: '1990-05-05',
		});
	});

	it('marks VOG absent when issue date is null', () => {
		expect(
			mapLoadedTeacherProfile(
				{ bio: null, coc_issued_on: null },
				{ first_name: 'Jan', last_name: 'Docent', email: null, phone_number: null, date_of_birth: null },
			),
		).toEqual({
			bio: '',
			cocIssuedOn: '',
			hasCoc: false,
			firstName: 'Jan',
			lastName: 'Docent',
			email: '',
			phoneNumber: '',
			dateOfBirth: null,
		});
	});
});

describe('isTeacherProfileCocValid', () => {
	it('allows save when VOG is off even without a date', () => {
		expect(isTeacherProfileCocValid({ hasCoc: false, cocIssuedOn: '' })).toBe(true);
	});

	it('requires a date when VOG is on', () => {
		expect(isTeacherProfileCocValid({ hasCoc: true, cocIssuedOn: '' })).toBe(false);
		expect(isTeacherProfileCocValid({ hasCoc: true, cocIssuedOn: '2023-12-06' })).toBe(true);
	});
});

describe('hasTeacherProfileFormChanges', () => {
	it('returns false when only whitespace differs on saved fields', () => {
		const base = {
			bio: 'Bio',
			hasCoc: true,
			cocIssuedOn: '2023-12-06',
			firstName: 'Jan',
			lastName: 'Docent',
			phoneNumber: '0612345678',
			dateOfBirth: null as string | null,
		};
		expect(hasTeacherProfileFormChanges(base, { ...base, firstName: ' Jan ', bio: ' Bio ' })).toBe(false);
	});
});

const namedProfileForm = {
	hasCoc: false,
	cocIssuedOn: '',
	firstName: 'Jan',
	lastName: 'Docent',
};

describe('canSubmitTeacherProfileForm', () => {
	it('requires edit permission', () => {
		expect(canSubmitTeacherProfileForm(false, namedProfileForm, true, true, true)).toBe(false);
	});

	it('requires non-empty names', () => {
		expect(
			canSubmitTeacherProfileForm(
				true,
				{ ...namedProfileForm, firstName: '', lastName: 'Docent' },
				true,
				true,
				true,
			),
		).toBe(false);
		expect(
			canSubmitTeacherProfileForm(
				true,
				{ ...namedProfileForm, firstName: 'Jan', lastName: '  ' },
				true,
				true,
				true,
			),
		).toBe(false);
	});

	it('requires a VOG date when VOG is on', () => {
		expect(
			canSubmitTeacherProfileForm(true, { ...namedProfileForm, hasCoc: true, cocIssuedOn: '' }, true, true, true),
		).toBe(false);
	});

	it('blocks submit when VOG date draft is not synced', () => {
		expect(
			canSubmitTeacherProfileForm(
				true,
				{ ...namedProfileForm, hasCoc: true, cocIssuedOn: '2023-12-06' },
				false,
				true,
				true,
			),
		).toBe(false);
	});

	it('allows submit when VOG is off', () => {
		expect(canSubmitTeacherProfileForm(true, namedProfileForm, false, true, true)).toBe(true);
	});

	it('allows submit when VOG date is present and draft is synced', () => {
		expect(
			canSubmitTeacherProfileForm(
				true,
				{ ...namedProfileForm, hasCoc: true, cocIssuedOn: '2023-12-06' },
				true,
				true,
				true,
			),
		).toBe(true);
	});
});

describe('buildTeacherProfileUpdate', () => {
	it('clears coc date when VOG is off', () => {
		expect(
			buildTeacherProfileUpdate({
				bio: '',
				hasCoc: false,
				cocIssuedOn: '2023-12-06',
				firstName: 'Jan',
				lastName: 'Docent',
				phoneNumber: '',
				dateOfBirth: null,
			}),
		).toEqual({
			bio: null,
			coc_issued_on: null,
		});
	});

	it('persists coc date when VOG is on', () => {
		expect(
			buildTeacherProfileUpdate({
				bio: '\tHello   world\n',
				hasCoc: true,
				cocIssuedOn: '2023-12-06',
				firstName: 'Jan',
				lastName: 'Docent',
				phoneNumber: '',
				dateOfBirth: null,
			}),
		).toEqual({
			bio: 'Hello   world',
			coc_issued_on: '2023-12-06',
		});
	});
});

describe('buildTeacherProfileNameUpdate', () => {
	it('collapses whitespace in names and trims phone', () => {
		expect(
			buildTeacherProfileNameUpdate({
				bio: '',
				hasCoc: false,
				cocIssuedOn: '',
				firstName: '\tJan   Piet  ',
				lastName: ' Docent ',
				phoneNumber: ' 0612345678 ',
				dateOfBirth: '1990-05-05',
			}),
		).toEqual({
			first_name: 'Jan Piet',
			last_name: 'Docent',
			phone_number: '0612345678',
			date_of_birth: '1990-05-05',
		});
	});
});

describe('canSaveTeacherProfile', () => {
	it('returns true when all save preconditions are met', () => {
		expect(canSaveTeacherProfile('teacher-1', 'user-1', true, true)).toBe(true);
	});

	it('returns false when editing is disabled', () => {
		expect(canSaveTeacherProfile('teacher-1', 'user-1', false, true)).toBe(false);
	});
});

describe('createTeacherProfileFormState', () => {
	it('builds initial form state from props including VOG flag', () => {
		expect(
			createTeacherProfileFormState({
				initialBio: 'Bio',
				initialFirstName: 'Jan',
				initialLastName: 'Docent',
				initialEmail: 'jan@example.com',
				initialPhoneNumber: '0612345678',
				initialCocIssuedOn: '2023-12-06',
			}),
		).toEqual({
			bio: 'Bio',
			firstName: 'Jan',
			lastName: 'Docent',
			email: 'jan@example.com',
			phoneNumber: '0612345678',
			dateOfBirth: null,
			cocIssuedOn: '2023-12-06',
			hasCoc: true,
		});
	});
});

describe('applyTeacherProfileInitials', () => {
	it('updates only provided initial fields', () => {
		expect(
			applyTeacherProfileInitials(
				{
					bio: 'Current bio',
					firstName: 'Current',
					lastName: 'Name',
					email: 'current@example.com',
					phoneNumber: '0612345678',
					dateOfBirth: null,
					cocIssuedOn: '',
					hasCoc: false,
				},
				{ initialBio: 'New bio' },
			),
		).toEqual({
			bio: 'New bio',
			firstName: 'Current',
			lastName: 'Name',
			email: 'current@example.com',
			phoneNumber: '0612345678',
			dateOfBirth: null,
			cocIssuedOn: '',
			hasCoc: false,
		});
	});
});
