import { describe, expect, it } from 'bun:test';
import { isValidNlPhone } from '../../../src/lib/profile/phoneHelpers';

describe('isValidNlPhone', () => {
	it('accepts exactly 10 digits and rejects other lengths', () => {
		expect(isValidNlPhone('0612345678')).toBe(true);
		expect(isValidNlPhone('06 1234 5678')).toBe(true);
		expect(isValidNlPhone('061234567')).toBe(false);
		expect(isValidNlPhone('06123456789')).toBe(false);
	});
});
