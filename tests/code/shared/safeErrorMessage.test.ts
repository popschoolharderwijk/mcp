import { describe, expect, it } from 'bun:test';
import { getSafeErrorMessage } from '../../../supabase/functions/_shared/http/errors';

describe('getSafeErrorMessage', () => {
	it('returns only the first line of an Error message', () => {
		expect(getSafeErrorMessage(new Error('Kon factuur niet maken\n    at billing.ts:10:1'))).toBe(
			'Kon factuur niet maken',
		);
	});

	it('keeps a long first line intact while stripping trailing stack lines', () => {
		const longMessage = `${'x'.repeat(350)} excluded_payment_method_types`;
		expect(getSafeErrorMessage(new Error(`${longMessage}\nat hidden`))).toBe(longMessage);
	});

	it('uses the fallback for values that are not Error instances', () => {
		expect(getSafeErrorMessage('Error: secret\n    at internal (/app/handler.ts:12:3)')).toBe('Onverwachte fout');
		expect(getSafeErrorMessage({ message: 'raw object', stack: 'at internal' }, 'Kon niet syncen')).toBe(
			'Kon niet syncen',
		);
		expect(getSafeErrorMessage(undefined)).toBe('Onverwachte fout');
	});
});
