import { describe, expect, it } from 'bun:test';
import { collectMyStudentLessonTypes } from '../../../src/lib/students/myStudentsPageHelpers';

describe('collectMyStudentLessonTypes', () => {
	it('deduplicates lesson types from agreements', () => {
		const lessonTypes = collectMyStudentLessonTypes({
			user_id: 'student-1',
			first_name: 'Anna',
			last_name: 'Jansen',
			email: 'student@example.com',
			avatar_url: null,
			phone_number: null,
			active_agreements_count: 2,
			agreements_count: 2,
			agreements: [
				{
					id: 'agreement-1',
					day_of_week: 1,
					start_time: '14:00:00',
					start_date: '2026-01-01',
					end_date: null,
					is_active: true,
					notes: null,
					duration_minutes: 45,
					frequency: 'weekly',
					price_youth_cents: 2000,
					price_adult_cents: 2500,
					teacher_user_id: 'teacher-1',
					teacher: { first_name: 'Tom', last_name: 'Docent', avatar_url: null },
					lesson_type: { id: 'lt-1', name: 'Piano', icon: 'piano', color: '#000000' },
				},
				{
					id: 'agreement-2',
					day_of_week: 2,
					start_time: '15:00:00',
					start_date: '2026-01-01',
					end_date: null,
					is_active: true,
					notes: null,
					duration_minutes: 45,
					frequency: 'weekly',
					price_youth_cents: 2000,
					price_adult_cents: 2500,
					teacher_user_id: 'teacher-1',
					teacher: { first_name: 'Tom', last_name: 'Docent', avatar_url: null },
					lesson_type: { id: 'lt-1', name: 'Piano', icon: 'piano', color: '#000000' },
				},
			],
		} as never);

		expect(lessonTypes).toEqual([{ id: 'lt-1', name: 'Piano', icon: 'piano', color: '#000000' }]);
	});
});
