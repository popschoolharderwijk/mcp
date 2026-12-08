import { describe, expect, it } from 'bun:test';
import { formatAgreementCount } from '../../../src/lib/students/studentsPageHelpers';

describe('studentsPageHelpers', () => {
	it('formats agreement count labels', () => {
		expect(formatAgreementCount(1)).toBe('1 lesovereenkomst');
		expect(formatAgreementCount(2)).toBe('2 lesovereenkomsten');
	});
});
