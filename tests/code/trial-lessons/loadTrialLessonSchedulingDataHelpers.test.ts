import { describe, expect, it } from 'bun:test';
import {
	agendaEventOverlapsSchedulingRange,
	buildTeachersMap,
	groupAgendaEventsByTeacher,
	groupAgreementsByTeacher,
	groupAvailabilityByTeacher,
	groupTrialsByTeacher,
	mapTeacherIdsFromLessonTypes,
	mapTeacherIdsFromTeachers,
} from '../../../src/lib/trial-lessons/loadTrialLessonSchedulingDataHelpers';

describe('agendaEventOverlapsSchedulingRange', () => {
	it('keeps multi-day events that started before fromDate', () => {
		expect(
			agendaEventOverlapsSchedulingRange(
				{
					start_date: '2026-09-01',
					end_date: '2026-09-10',
					recurring: false,
					recurring_end_date: null,
				},
				'2026-09-07',
				'2026-09-14',
			),
		).toBe(true);
	});

	it('keeps recurring events that started before fromDate when series still open', () => {
		expect(
			agendaEventOverlapsSchedulingRange(
				{
					start_date: '2026-08-01',
					end_date: null,
					recurring: true,
					recurring_end_date: null,
				},
				'2026-09-07',
				'2026-09-14',
			),
		).toBe(true);
	});

	it('drops recurring events that ended before fromDate', () => {
		expect(
			agendaEventOverlapsSchedulingRange(
				{
					start_date: '2026-08-01',
					end_date: null,
					recurring: true,
					recurring_end_date: '2026-09-01',
				},
				'2026-09-07',
				'2026-09-14',
			),
		).toBe(false);
	});
});

describe('mapTeacherIdsFromLessonTypes', () => {
	it('maps teacher user ids', () => {
		expect(mapTeacherIdsFromLessonTypes([{ teacher_user_id: 't-1' }, { teacher_user_id: 't-2' }])).toEqual([
			't-1',
			't-2',
		]);
	});
});

describe('mapTeacherIdsFromTeachers', () => {
	it('maps teacher rows', () => {
		expect(mapTeacherIdsFromTeachers([{ user_id: 't-1' }])).toEqual(['t-1']);
	});
});

describe('buildTeachersMap', () => {
	it('maps profiles to teacher info', () => {
		const map = buildTeachersMap([{ user_id: 't-1', first_name: 'Jan', last_name: 'Docent', avatar_url: null }]);
		expect(map.get('t-1')).toEqual({
			user_id: 't-1',
			first_name: 'Jan',
			last_name: 'Docent',
			avatar_url: null,
		});
	});
});

describe('groupAvailabilityByTeacher', () => {
	it('groups slots per teacher including room name', () => {
		const map = groupAvailabilityByTeacher([
			{
				teacher_user_id: 't-1',
				day_of_week: 1,
				start_time: '09:00',
				end_time: '12:00',
				rooms: { name: 'Studio' },
			},
		]);
		expect(map.get('t-1')).toEqual([
			{ day_of_week: 1, start_time: '09:00', end_time: '12:00', room_name: 'Studio' },
		]);
	});
});

describe('groupAgreementsByTeacher', () => {
	it('includes agreements that end on or after from date', () => {
		const map = groupAgreementsByTeacher(
			[
				{
					teacher_user_id: 't-1',
					day_of_week: 2,
					start_time: '10:00',
					start_date: '2026-01-01',
					end_date: '2026-07-01',
					duration_minutes: 45,
					frequency: 'weekly',
				},
			],
			'2026-07-01',
		);
		expect(map.get('t-1')).toEqual([
			{
				day_of_week: 2,
				start_time: '10:00',
				start_date: '2026-01-01',
				end_date: '2026-07-01',
				duration_minutes: 45,
				frequency: 'weekly',
			},
		]);
	});

	it('skips agreements ended before from date', () => {
		const map = groupAgreementsByTeacher(
			[
				{
					teacher_user_id: 't-1',
					day_of_week: 1,
					start_time: '09:00',
					start_date: '2026-01-01',
					end_date: '2026-06-01',
					duration_minutes: 45,
					frequency: 'weekly',
				},
			],
			'2026-07-01',
		);
		expect(map.get('t-1')).toBeUndefined();
	});
});

describe('groupTrialsByTeacher', () => {
	it('groups scheduled trials per teacher', () => {
		const map = groupTrialsByTeacher([
			{
				teacher_user_id: 't-1',
				scheduled_date: '2026-09-07',
				scheduled_start_time: '14:00',
				duration_minutes: 30,
				status: 'scheduled',
			},
		]);
		expect(map.get('t-1')).toEqual([
			{
				teacher_user_id: 't-1',
				scheduled_date: '2026-09-07',
				scheduled_start_time: '14:00',
				duration_minutes: 30,
			},
		]);
	});

	it('skips cancelled trials', () => {
		const map = groupTrialsByTeacher([
			{
				teacher_user_id: 't-1',
				scheduled_date: '2026-09-07',
				scheduled_start_time: '14:00',
				duration_minutes: 30,
				status: 'cancelled',
			},
		]);
		expect(map.get('t-1')).toBeUndefined();
	});
});

describe('groupAgendaEventsByTeacher', () => {
	it('groups manual and project events by teacher participant', () => {
		const map = groupAgendaEventsByTeacher(
			[
				{ event_id: 'ev-1', user_id: 't-1' },
				{ event_id: 'ev-2', user_id: 't-1' },
				{ event_id: 'ev-3', user_id: 't-2' },
			],
			[
				{
					id: 'ev-1',
					start_date: '2026-09-07',
					end_date: '2026-09-07',
					start_time: '10:00:00',
					end_time: '11:00:00',
					is_all_day: false,
					recurring: false,
					recurring_frequency: null,
					recurring_end_date: null,
					source_type: 'manual',
				},
				{
					id: 'ev-2',
					start_date: '2026-09-08',
					end_date: '2026-09-08',
					start_time: '09:00:00',
					end_time: '09:30:00',
					is_all_day: false,
					recurring: false,
					recurring_frequency: null,
					recurring_end_date: null,
					source_type: 'lesson_agreement',
				},
				{
					id: 'ev-3',
					start_date: '2026-09-09',
					end_date: '2026-09-09',
					start_time: '13:00:00',
					end_time: '14:00:00',
					is_all_day: false,
					recurring: false,
					recurring_frequency: null,
					recurring_end_date: null,
					source_type: 'project',
				},
			],
		);
		expect(map.get('t-1')).toEqual([
			{
				start_date: '2026-09-07',
				end_date: '2026-09-07',
				start_time: '10:00:00',
				end_time: '11:00:00',
				is_all_day: false,
				recurring: false,
				recurring_frequency: null,
				recurring_end_date: null,
			},
		]);
		expect(map.get('t-2')).toHaveLength(1);
	});
});
