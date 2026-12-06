import { describe, expect, it } from 'bun:test';
import {
	buildCreateStudentPayload,
	buildStudentProfileUpdateFields,
	buildStudentRecordUpdateFields,
	hasStudentFormScopeChanges,
	resolveCreateStudentInvokeResult,
} from '../../../src/components/students/studentFormPersistenceHelpers';
import { emptyStudentForm } from '../../../src/components/students/studentFormTypes';

describe('buildCreateStudentPayload', () => {
	it('includes existing user id for existing-user mode', () => {
		expect(buildCreateStudentPayload(emptyStudentForm, 'existing-user', 'user-1')).toEqual({
			mode: 'existing-user',
			existing_user_id: 'user-1',
			email: '',
			first_name: undefined,
			last_name: undefined,
			phone_number: undefined,
			date_of_birth: null,
			parent_name: null,
			parent_email: null,
			parent_phone_number: null,
		});
	});

	it('omits existing user id for new-user mode', () => {
		expect(buildCreateStudentPayload(emptyStudentForm, 'new-user', null)).toEqual({
			mode: 'new-user',
			existing_user_id: undefined,
			email: '',
			first_name: undefined,
			last_name: undefined,
			phone_number: undefined,
			date_of_birth: null,
			parent_name: null,
			parent_email: null,
			parent_phone_number: null,
		});
	});
});

describe('buildStudentProfileUpdateFields', () => {
	it('keeps names as compact strings on profile scope without address fields', () => {
		expect(buildStudentProfileUpdateFields({ ...emptyStudentForm, last_name: 'Bakker' }, 'profile')).toEqual({
			first_name: '',
			last_name: 'Bakker',
			phone_number: null,
			date_of_birth: null,
		});
	});

	it('collapses names and trims phone on profile scope', () => {
		expect(
			buildStudentProfileUpdateFields(
				{
					...emptyStudentForm,
					first_name: '  Anna   Marie ',
					last_name: '  Bakker  ',
					phone_number: ' 0612345678 ',
					date_of_birth: '2010-02-14',
					postal_code: '1234A',
				},
				'profile',
			),
		).toEqual({
			first_name: 'Anna Marie',
			last_name: 'Bakker',
			phone_number: '0612345678',
			date_of_birth: '2010-02-14',
		});
	});

	it('returns only address fields on address scope', () => {
		expect(
			buildStudentProfileUpdateFields(
				{
					...emptyStudentForm,
					first_name: 'Anna',
					street_name: 'Hoofdstraat',
					house_number: '12',
					postal_code: '1234 AB',
					city: 'Amsterdam',
					country_code: 'NL',
				},
				'address',
			),
		).toEqual({
			street_name: 'Hoofdstraat',
			house_number: '12',
			postal_code: '1234AB',
			city: 'Amsterdam',
			country_code: 'NL',
		});
	});

	it('returns null on parent scope', () => {
		expect(buildStudentProfileUpdateFields(emptyStudentForm, 'parent')).toBeNull();
	});
});

describe('buildStudentRecordUpdateFields', () => {
	it('returns null on profile scope', () => {
		expect(
			buildStudentRecordUpdateFields(
				{
					...emptyStudentForm,
					date_of_birth: '2010-02-14',
					parent_name: 'Ouder',
				},
				'profile',
			),
		).toBeNull();
	});

	it('returns only parent fields on parent scope', () => {
		expect(
			buildStudentRecordUpdateFields(
				{
					...emptyStudentForm,
					parent_name: 'Ouder Anna',
					parent_email: 'ouder@example.com',
					parent_phone_number: '0612345678',
					date_of_birth: '2010-02-14',
				},
				'parent',
			),
		).toEqual({
			parent_name: 'Ouder Anna',
			parent_email: 'ouder@example.com',
			parent_phone_number: '0612345678',
		});
	});

	it('returns null on address scope', () => {
		expect(buildStudentRecordUpdateFields(emptyStudentForm, 'address')).toBeNull();
	});
});

describe('hasStudentFormScopeChanges', () => {
	it('ignores whitespace-only profile edits', () => {
		const initial = { ...emptyStudentForm, first_name: 'Anna', last_name: 'Bakker' };
		expect(
			hasStudentFormScopeChanges(initial, { ...initial, first_name: ' Anna ', last_name: ' Bakker ' }, 'profile'),
		).toBe(false);
	});

	it('scopes dirty detection so profile-only edits do not dirty parent', () => {
		const initial = {
			...emptyStudentForm,
			first_name: 'Anna',
			parent_name: 'Ouder',
		};
		expect(hasStudentFormScopeChanges(initial, { ...initial, first_name: 'Anne' }, 'parent')).toBe(false);
		expect(hasStudentFormScopeChanges(initial, { ...initial, parent_name: 'Mama' }, 'parent')).toBe(true);
	});
});

describe('resolveCreateStudentInvokeResult', () => {
	it('returns invoke error payload', () => {
		expect(resolveCreateStudentInvokeResult({ error: 'duplicate' })).toEqual({
			ok: false,
			title: 'Fout bij aanmaken leerling',
			description: 'duplicate',
		});
	});

	it('returns success with user id', () => {
		expect(resolveCreateStudentInvokeResult({ user_id: 'user-1' })).toEqual({
			ok: true,
			userId: 'user-1',
		});
	});
});
