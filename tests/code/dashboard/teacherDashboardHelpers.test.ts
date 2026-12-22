import { describe, expect, it } from 'bun:test';
import { NAV_LABELS } from '../../../src/config/nav-items';
import {
	assembleTeacherDashboardData,
	buildTeacherDashboardStatItems,
} from '../../../src/lib/dashboard/teacherDashboardHelpers';

describe('assembleTeacherDashboardData', () => {
	it('combines teacher statistics with availability slots', () => {
		expect(
			assembleTeacherDashboardData({
				agreements: [
					{ student_user_id: 's1', scheduled_classes: { max_participants: 1 } },
					{ student_user_id: 's2', scheduled_classes: { max_participants: 8 } },
				],
				recentStudentsData: null,
				availableSlots: 4,
			}),
		).toEqual({
			stats: {
				studentCount: 2,
				lessonsPerWeek: 2,
				groupLessons: 1,
				upcomingLessons: 2,
				availableSlots: 4,
			},
			recentStudents: [],
		});
	});
});

describe('buildTeacherDashboardStatItems', () => {
	it('uses teacher destinations and nav labels', () => {
		expect(
			buildTeacherDashboardStatItems({
				studentCount: 2,
				lessonsPerWeek: 3,
				groupLessons: 1,
				upcomingLessons: 3,
				availableSlots: 4,
			}),
		).toEqual([
			{
				key: 'myStudents',
				title: NAV_LABELS.myStudents,
				value: 2,
				href: '/students/my-students',
			},
			{
				key: 'agreements',
				title: NAV_LABELS.agreements,
				value: 3,
				href: '/agreements',
			},
			{
				key: 'lessonGroups',
				title: NAV_LABELS.lessonGroups,
				value: 1,
				href: '/agenda',
			},
			{
				key: 'availability',
				title: NAV_LABELS.availability,
				value: 4,
				href: '/teachers/my-availability',
			},
		]);
	});
});
