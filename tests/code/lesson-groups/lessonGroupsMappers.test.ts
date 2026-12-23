import { describe, expect, it } from 'bun:test';
import { buildMemberMap, mapScheduledClassTableRow } from '../../../src/lib/lesson-groups/lessonGroupsMappers';
import type { ScheduledClassRow } from '../../../src/types/lesson-agreements';

describe('buildMemberMap', () => {
	it('groups seated students and fills missing profile fields', () => {
		const map = buildMemberMap(
			[
				{ scheduled_class_id: 'c1', student_user_id: 's1' },
				{ scheduled_class_id: 'c1', student_user_id: 's2' },
			],
			new Map([['s1', { user_id: 's1', first_name: 'Ann', last_name: 'A', email: 'a@x.nl' }]]),
		);
		expect(map.get('c1')).toEqual([
			{ user_id: 's1', first_name: 'Ann', last_name: 'A', email: 'a@x.nl' },
			{ user_id: 's2', first_name: null, last_name: null, email: null },
		]);
	});
});

describe('mapScheduledClassTableRow', () => {
	it('maps lesson type, offering and teacher with fallbacks', () => {
		const scheduledClass = {
			id: 'c1',
			lesson_type_id: 'lt1',
			lesson_form_id: 'off1',
			teacher_user_id: 't1',
			day_of_week: 1,
			start_time: '09:00:00',
		} as ScheduledClassRow;
		const mapped = mapScheduledClassTableRow(
			scheduledClass,
			new Map([['lt1', { name: 'Gitaar' }]]),
			new Map([['off1', { name: 'Duo' }]]),
			new Map(),
			new Map(),
			'Maandag',
			'09:00',
		);
		expect(mapped.lesson_type_name).toBe('Gitaar');
		expect(mapped.lesson_form_name).toBe('Duo');
		expect(mapped.display_name).toBe('Duo · Maandag 09:00');
		expect(mapped.teacher_first_name).toBeNull();
		expect(mapped.members).toEqual([]);
	});

	it('uses a dash when lesson type or offering is missing', () => {
		const scheduledClass = {
			id: 'c2',
			lesson_type_id: 'missing',
			lesson_form_id: 'missing',
			teacher_user_id: 't1',
		} as ScheduledClassRow;
		const mapped = mapScheduledClassTableRow(
			scheduledClass,
			new Map(),
			new Map(),
			new Map(),
			new Map(),
			'Dinsdag',
			'10:00',
		);
		expect(mapped.lesson_type_name).toBe('—');
		expect(mapped.lesson_form_name).toBe('—');
	});
});
