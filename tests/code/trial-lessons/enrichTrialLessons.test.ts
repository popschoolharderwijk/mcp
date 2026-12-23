import { beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test';
import { UNKNOWN_ROOM_LABEL } from '../../../src/lib/email/sendAgreementCreatedMailsHelpers';

type QueryResult = { data: unknown; error: null };

let profilesResult: QueryResult = { data: [], error: null };
let lessonTypesResult: QueryResult = { data: [], error: null };
let availabilityResult: QueryResult = { data: [], error: null };

const supabaseMock = {
	from: (table: string) => ({
		select: () => ({
			in: () =>
				Promise.resolve(
					table === 'assigned_teacher_display'
						? profilesResult
						: table === 'lesson_types'
							? lessonTypesResult
							: table === 'teacher_availability'
								? availabilityResult
								: { data: [], error: null },
				),
		}),
	}),
};

mock.module('../../../src/integrations/supabase/client', () => ({
	supabase: supabaseMock,
}));

const trial = {
	id: 'trial-1',
	signup_request_id: 'req-1',
	student_user_id: 'stu-1',
	teacher_user_id: 'tea-1',
	lesson_type_id: 'lt-1',
	lesson_form_id: null,
	lesson_form_option_id: null,
	room_id: null,
	scheduled_class_id: null,
	scheduled_date: '2026-09-07',
	scheduled_start_time: '14:00:00',
	duration_minutes: 60,
	agenda_event_id: null,
	given_at: null,
	cancelled_at: null,
	notes: null,
	created_at: '2026-01-01T00:00:00Z',
	updated_at: '2026-01-01T00:00:00Z',
	created_by: null,
	updated_by: null,
};

describe('enrichTrialLessons', () => {
	let enrichTrialLessons: typeof import('../../../src/lib/trial-lessons/enrichTrialLessons').enrichTrialLessons;

	beforeAll(async () => {
		({ enrichTrialLessons } = await import('../../../src/lib/trial-lessons/enrichTrialLessons'));
	});

	beforeEach(() => {
		profilesResult = {
			data: [
				{
					user_id: 'tea-1',
					first_name: 'Piet',
					last_name: 'Docent',
					avatar_url: 'https://example.com/piet.png',
					email: 'piet@example.com',
					phone_number: '0612345678',
				},
			],
			error: null,
		};
		lessonTypesResult = {
			data: [{ id: 'lt-1', name: 'Piano' }],
			error: null,
		};
		availabilityResult = {
			data: [
				{
					teacher_user_id: 'tea-1',
					day_of_week: 1,
					start_time: '13:00:00',
					end_time: '16:00:00',
					rooms: { name: 'Studio A' },
				},
			],
			error: null,
		};
	});

	it('adds teacher profile, lesson type name, and room from availability', async () => {
		const result = await enrichTrialLessons([trial]);
		expect(result).toHaveLength(1);
		expect(result[0]?.teacher).toEqual({
			user_id: 'tea-1',
			first_name: 'Piet',
			last_name: 'Docent',
			email: 'piet@example.com',
			phone_number: '0612345678',
			avatar_url: 'https://example.com/piet.png',
		});
		expect(result[0]?.lesson_type_name).toBe('Piano');
		expect(result[0]?.created_by_profile).toBeNull();
		expect(result[0]?.room_name).toBe('Studio A');
	});

	it('adds created_by profile when created_by is set', async () => {
		const scheduled = { ...trial, created_by: 'admin-1' };
		profilesResult = {
			data: [
				{
					user_id: 'tea-1',
					first_name: 'Piet',
					last_name: 'Docent',
					avatar_url: null,
					email: 'piet@example.com',
					phone_number: '0612345678',
				},
				{
					user_id: 'admin-1',
					first_name: 'Ada',
					last_name: 'Admin',
					avatar_url: 'https://example.com/ada.png',
					email: 'ada@example.com',
					phone_number: null,
				},
			],
			error: null,
		};
		const result = await enrichTrialLessons([scheduled]);
		expect(result[0]?.created_by_profile).toEqual({
			user_id: 'admin-1',
			first_name: 'Ada',
			last_name: 'Admin',
			email: 'ada@example.com',
			phone_number: null,
			avatar_url: 'https://example.com/ada.png',
		});
	});

	it('uses empty created_by profile when the scheduler profile is missing', async () => {
		const scheduled = { ...trial, created_by: 'admin-missing' };
		profilesResult = { data: [], error: null };
		const result = await enrichTrialLessons([scheduled]);
		expect(result[0]?.created_by_profile).toEqual({
			user_id: 'admin-missing',
			first_name: '',
			last_name: '',
			avatar_url: null,
			email: '',
			phone_number: null,
		});
	});

	it('uses empty profiles and unknown room when related records are missing', async () => {
		profilesResult = { data: [], error: null };
		lessonTypesResult = { data: [], error: null };
		availabilityResult = { data: [], error: null };
		const result = await enrichTrialLessons([trial]);
		expect(result[0]?.teacher).toEqual({
			user_id: 'tea-1',
			first_name: '',
			last_name: '',
			avatar_url: null,
			email: '',
			phone_number: null,
		});
		expect(result[0]?.lesson_type_name).toBeNull();
		expect(result[0]?.room_name).toBe(UNKNOWN_ROOM_LABEL);
	});

	it('returns an empty array for no trials', async () => {
		const result = await enrichTrialLessons([]);
		expect(result).toEqual([]);
	});
});
