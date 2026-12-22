import { describe, expect, it } from 'bun:test';
import { wizardSeatedStudentIds } from '../../../src/components/agreements/wizard/wizardFormTypes';

describe('wizardSeatedStudentIds', () => {
	it('uses the multi-student list when it is not empty', () => {
		expect(
			wizardSeatedStudentIds({
				studentUserId: 'stu-1',
				studentUserIds: ['stu-2', 'stu-3'],
			}),
		).toEqual(['stu-2', 'stu-3']);
	});

	it('falls back to the single student id when the list is empty', () => {
		expect(
			wizardSeatedStudentIds({
				studentUserId: 'stu-1',
				studentUserIds: [],
			}),
		).toEqual(['stu-1']);
	});

	it('returns no ids when neither the list nor the single student is set', () => {
		expect(
			wizardSeatedStudentIds({
				studentUserId: null,
				studentUserIds: [],
			}),
		).toEqual([]);
	});
});
