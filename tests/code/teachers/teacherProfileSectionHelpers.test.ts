import { describe, expect, it } from 'bun:test';
import {
	buildTeacherProfileUpdate,
	isTeacherProfileCocValid,
} from '../../../src/lib/teachers/teacherProfileSectionHelpers';

describe('isTeacherProfileCocValid', () => {
	it('allows save when VOG is off even without a date', () => {
		expect(isTeacherProfileCocValid({ hasCoc: false, cocIssuedOn: '' })).toBe(true);
	});

	it('requires a date when VOG is on', () => {
		expect(isTeacherProfileCocValid({ hasCoc: true, cocIssuedOn: '' })).toBe(false);
		expect(isTeacherProfileCocValid({ hasCoc: true, cocIssuedOn: '2023-12-06' })).toBe(true);
	});
});

describe('buildTeacherProfileUpdate', () => {
	it('clears coc date when VOG is off', () => {
		expect(
			buildTeacherProfileUpdate({
				bio: '',
				hasCoc: false,
				cocIssuedOn: '2023-12-06',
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
			}),
		).toEqual({
			bio: 'Hello   world',
			coc_issued_on: '2023-12-06',
		});
	});
});
