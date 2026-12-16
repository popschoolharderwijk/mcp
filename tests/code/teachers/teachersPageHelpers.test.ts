import { describe, expect, it } from 'bun:test';
import { buildTeachersPaginatedRpcParams } from '../../../src/lib/teachers/teachersPageHelpers';

describe('buildTeachersPaginatedRpcParams', () => {
	it('maps sort column and keeps search and lesson type filters', () => {
		expect(
			buildTeachersPaginatedRpcParams({
				limit: 10,
				offset: 0,
				search: 'piet',
				status: 'active',
				lessonTypeId: 'lt-1',
				sortColumn: 'name',
				sortDirection: 'asc',
			}),
		).toEqual({
			p_limit: 10,
			p_offset: 0,
			p_search: 'piet',
			p_status: 'active',
			p_lesson_type_id: 'lt-1',
			p_sort_column: 'name',
			p_sort_direction: 'asc',
		});
	});

	it('omits empty search and lesson type, and defaults null sort fields', () => {
		expect(
			buildTeachersPaginatedRpcParams({
				limit: 5,
				offset: 5,
				search: null,
				status: 'all',
				lessonTypeId: null,
				sortColumn: null,
				sortDirection: null,
			}),
		).toEqual({
			p_limit: 5,
			p_offset: 5,
			p_search: undefined,
			p_status: 'all',
			p_lesson_type_id: undefined,
			p_sort_column: 'name',
			p_sort_direction: 'asc',
		});
	});
});
