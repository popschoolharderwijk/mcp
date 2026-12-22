import { describe, expect, it } from 'bun:test';
import { computeTeacherStatistics } from '../../../src/lib/statistics/myStatisticsHelpers';

describe('computeTeacherStatistics', () => {
	it('counts unique students and classes with more than two seats', () => {
		expect(
			computeTeacherStatistics([
				{ student_user_id: 'student-1', scheduled_classes: { max_participants: 1 } },
				{ student_user_id: 'student-1', scheduled_classes: { max_participants: 8 } },
				{ student_user_id: 'student-2', scheduled_classes: [{ max_participants: 2 }] },
			]),
		).toEqual({
			studentCount: 2,
			lessonsPerWeek: 3,
			groupLessons: 1,
			upcomingLessons: 3,
		});
	});

	it('returns zero counts for an empty list', () => {
		expect(computeTeacherStatistics([])).toEqual({
			studentCount: 0,
			lessonsPerWeek: 0,
			groupLessons: 0,
			upcomingLessons: 0,
		});
	});

	it('treats missing class joins as one-seat classes', () => {
		expect(computeTeacherStatistics([{ student_user_id: 'student-1', scheduled_classes: null }])).toEqual({
			studentCount: 1,
			lessonsPerWeek: 1,
			groupLessons: 0,
			upcomingLessons: 1,
		});
	});
});
