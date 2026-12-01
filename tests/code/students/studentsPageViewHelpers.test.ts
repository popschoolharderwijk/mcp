import { describe, expect, it } from 'bun:test';
import {
	applyInitialStudentsSearchParam,
	buildStudentsRowActions,
} from '../../../src/lib/students/studentsPageViewHelpers';

describe('applyInitialStudentsSearchParam', () => {
	it('returns null when search param is absent', () => {
		let appliedQuery = '';
		expect(
			applyInitialStudentsSearchParam(new URLSearchParams(), (query) => {
				appliedQuery = query;
			}),
		).toBeNull();
		expect(appliedQuery).toBe('');
	});

	it('applies search param and returns updated params without search key', () => {
		let appliedQuery = '';
		const nextParams = applyInitialStudentsSearchParam(new URLSearchParams('search=anna&page=2'), (query) => {
			appliedQuery = query;
		});
		expect(appliedQuery).toBe('anna');
		expect(nextParams?.get('search')).toBeNull();
		expect(nextParams?.get('page')).toBe('2');
	});
});

describe('buildStudentsRowActions', () => {
	it('returns edit handler for privileged users', () => {
		const editedIds: string[] = [];
		const rowActions = buildStudentsRowActions(true, (student) => {
			editedIds.push(student.user_id);
		});
		rowActions.onEdit?.({ user_id: 'student-1' } as never);
		expect(editedIds).toEqual(['student-1']);
	});

	it('returns no handlers when user lacks privileges', () => {
		const rowActions = buildStudentsRowActions(false, () => {});
		expect(rowActions.onEdit).toBeUndefined();
	});
});
