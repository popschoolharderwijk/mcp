import { describe, expect, it } from 'bun:test';
import {
	getMissingRequiredProfileNameField,
	getRequiredProfileNamesError,
} from '../../../src/lib/profile/requiredProfileNamesHelpers';

describe('getMissingRequiredProfileNameField', () => {
	it('returns null when both names are present', () => {
		expect(getMissingRequiredProfileNameField('Anna', 'Jansen')).toBeNull();
	});

	it('returns first_name when first name is blank', () => {
		expect(getMissingRequiredProfileNameField('  ', 'Jansen')).toBe('first_name');
		expect(getMissingRequiredProfileNameField(null, 'Jansen')).toBe('first_name');
	});

	it('returns last_name when last name is blank', () => {
		expect(getMissingRequiredProfileNameField('Anna', '')).toBe('last_name');
		expect(getMissingRequiredProfileNameField('Anna', undefined)).toBe('last_name');
	});
});

describe('getRequiredProfileNamesError', () => {
	it('returns Dutch messages for blank names', () => {
		expect(getRequiredProfileNamesError('Anna', 'Jansen')).toBeNull();
		expect(getRequiredProfileNamesError('', 'Jansen')).toBe('Voornaam is verplicht');
		expect(getRequiredProfileNamesError('Anna', '   ')).toBe('Achternaam is verplicht');
	});
});
