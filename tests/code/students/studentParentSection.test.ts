import { describe, expect, it } from 'bun:test';
import {
	buildStudentParentUpdateFields,
	getStudentParentSaveError,
	hasStudentParentFormChanges,
	studentParentFormFromFields,
	studentParentValueKey,
} from '../../../src/lib/students/studentParentSectionHelpers';

describe('student parent section', () => {
	it('normalizes fields, builds update payload, and detects dirty state', () => {
		const form = studentParentFormFromFields({
			parent_name: ' Anna ',
			parent_email: ' a@b.nl ',
			parent_phone_number: ' 0612345678 ',
		});
		expect(form).toEqual({
			parent_name: 'Anna',
			parent_email: 'a@b.nl',
			parent_phone_number: '0612345678',
		});
		expect(buildStudentParentUpdateFields(form)).toEqual({
			parent_name: 'Anna',
			parent_email: 'a@b.nl',
			parent_phone_number: '0612345678',
		});
		expect(hasStudentParentFormChanges(form, form)).toBe(false);
		expect(hasStudentParentFormChanges(form, { ...form, parent_name: 'Piet' })).toBe(true);
	});

	it('treats whitespace-only differences as not dirty after normalize', () => {
		const baseline = studentParentFormFromFields({
			parent_name: 'Anna',
			parent_email: 'a@b.nl',
			parent_phone_number: '0612345678',
		});
		expect(
			hasStudentParentFormChanges(baseline, {
				parent_name: ' Anna ',
				parent_email: ' a@b.nl ',
				parent_phone_number: '0612345678',
			}),
		).toBe(false);
	});

	it('rejects invalid parent phones and null value keys', () => {
		expect(
			getStudentParentSaveError({
				parent_name: 'Anna',
				parent_email: 'a@b.nl',
				parent_phone_number: '061234567',
			}),
		).toBe('Ouder telefoonnummer moet 10 cijfers bevatten');
		expect(studentParentValueKey(null)).toBeNull();
	});
});
