import { describe, expect, it } from 'bun:test';
import { isStudentDetailPath } from '../../../src/lib/students/studentRouteHelpers';

describe('isStudentDetailPath', () => {
	it('matches student detail and tab routes', () => {
		expect(isStudentDetailPath('/students/50000000-0001-0000-0000-000000000000')).toBe(true);
		expect(isStudentDetailPath('/students/50000000-0001-0000-0000-000000000000/profile')).toBe(true);
	});

	it('rejects collection and unrelated routes', () => {
		expect(isStudentDetailPath('/students')).toBe(false);
		expect(isStudentDetailPath('/students/my-students')).toBe(false);
		expect(isStudentDetailPath('/students/my-students/extra')).toBe(false);
		expect(isStudentDetailPath('/teachers/abc')).toBe(false);
	});
});
