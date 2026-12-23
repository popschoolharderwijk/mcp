import { beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test';

const classRow = {
	lesson_type_id: 'lt-1',
	lesson_form_id: 'off-1',
	lesson_form_option_id: 'opt-1',
	duration_minutes: 45,
	frequency: 'weekly' as const,
	price_youth_cents: 2500,
	price_adult_cents: 3000,
	start_date: '2026-09-01',
	end_date: null as string | null,
	teacher_user_id: 'teacher-1',
	day_of_week: 1,
	start_time: '09:00',
	room_id: null as string | null,
};

let classResult: { data: typeof classRow | null; error: { message: string } | null } = {
	data: classRow,
	error: null,
};
let membersResult: { data: { student_user_id: string; end_date: string | null }[] | null } = {
	data: [
		{ student_user_id: 'student-1', end_date: null },
		{ student_user_id: 'student-2', end_date: '2099-01-01' },
		{ student_user_id: 'student-3', end_date: '2000-01-01' },
	],
};

const toastErrors: string[] = [];
const navigatedTo: string[] = [];

const supabaseMock = {
	from: (table: string) => {
		const queries = {
			scheduled_classes: {
				select: () => ({
					eq: () => ({
						single: () => Promise.resolve(classResult),
					}),
				}),
			},
			lesson_agreements: {
				select: () => ({
					eq: () => Promise.resolve(membersResult),
				}),
			},
		};
		return queries[table as keyof typeof queries];
	},
};

mock.module('sonner', () => ({
	toast: {
		error: (message: string) => {
			toastErrors.push(message);
		},
	},
}));

mock.module('../../../src/integrations/supabase/client', () => ({
	supabase: supabaseMock,
}));

mock.module('@/integrations/supabase/client', () => ({
	supabase: supabaseMock,
}));

describe('fetchLessonGroupForEdit', () => {
	let fetchLessonGroupForEdit: typeof import('../../../src/components/lesson-groups/wizard/lessonGroupDataLoadHelpers').fetchLessonGroupForEdit;

	beforeAll(async () => {
		({ fetchLessonGroupForEdit } = await import(
			'../../../src/components/lesson-groups/wizard/lessonGroupDataLoadHelpers'
		));
	});

	beforeEach(() => {
		classResult = { data: classRow, error: null };
		membersResult = {
			data: [
				{ student_user_id: 'student-1', end_date: null },
				{ student_user_id: 'student-2', end_date: '2099-01-01' },
				{ student_user_id: 'student-3', end_date: '2000-01-01' },
			],
		};
		toastErrors.length = 0;
		navigatedTo.length = 0;
	});

	it('maps a scheduled class and open members to edit initial state', async () => {
		const result = await fetchLessonGroupForEdit('cls-1', '2027-06-30', (path) => {
			navigatedTo.push(String(path));
		});
		expect(result).toEqual({
			lessonTypeId: 'lt-1',
			lessonFormId: 'off-1',
			lessonFormOptionId: 'opt-1',
			durationMinutes: 45,
			frequency: 'weekly',
			priceYouthCents: 2500,
			priceAdultCents: 3000,
			startDate: '2026-09-01',
			endDate: '2027-06-30',
			teacherUserId: 'teacher-1',
			slot: {
				day_of_week: 1,
				start_time: '09:00',
				end_time: '09:00',
				status: 'free',
				occupiedOccurrences: 0,
				totalOccurrences: 0,
			},
			roomId: null,
			memberIds: ['student-1', 'student-2'],
		});
		expect(navigatedTo).toEqual([]);
	});

	it('uses the class end date when present', async () => {
		classResult = { data: { ...classRow, end_date: '2026-12-31' }, error: null };
		membersResult = { data: [] };
		const result = await fetchLessonGroupForEdit('cls-1', '2027-06-30', () => {});
		expect(result?.endDate).toBe('2026-12-31');
	});

	it('returns null and redirects when the class is missing', async () => {
		classResult = { data: null, error: { message: 'not found' } };
		const result = await fetchLessonGroupForEdit('cls-missing', '2027-06-30', (path) => {
			navigatedTo.push(String(path));
		});
		expect(result).toBeNull();
		expect(toastErrors).toEqual(['Klas niet gevonden']);
		expect(navigatedTo).toEqual(['/lesson-groups']);
	});
});
