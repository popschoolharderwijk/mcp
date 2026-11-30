import { beforeAll, beforeEach, describe, expect, it } from 'bun:test';

type TableResult = { data: unknown; error: { message: string } | null };

const tableResults: Record<string, TableResult> = {};

function thenableResult(table: string) {
	const result = tableResults[table] ?? { data: [], error: null };
	const promise = Promise.resolve(result);
	return Object.assign(promise, {
		select: () => thenableResult(table),
		eq: () => thenableResult(table),
		in: () => thenableResult(table),
		lte: () => thenableResult(table),
	});
}

describe('checkTeacherSlotConflictResponse', () => {
	let checkTeacherSlotConflictResponse: typeof import('../../../supabase/functions/schedule-trial-lesson/checkTeacherSlotConflict').checkTeacherSlotConflictResponse;

	beforeAll(async () => {
		({ checkTeacherSlotConflictResponse } = await import(
			'../../../supabase/functions/schedule-trial-lesson/checkTeacherSlotConflict'
		));
	});

	beforeEach(() => {
		for (const key of Object.keys(tableResults)) delete tableResults[key];
	});

	const admin = {
		from: (table: string) => thenableResult(table),
	} as never;

	it('returns null when the slot is free', async () => {
		tableResults.agenda_participants = { data: [], error: null };
		tableResults.trial_lessons = { data: [], error: null };
		tableResults.lesson_agreements = { data: [], error: null };
		const response = await checkTeacherSlotConflictResponse(admin, {
			teacherUserId: 'tea-1',
			scheduledDate: '2026-09-07',
			scheduledStartTime: '10:00:00',
			endTime: '10:30',
		});
		expect(response).toBeNull();
	});

	it('returns 409 when a manual appointment occupies the slot', async () => {
		tableResults.agenda_participants = { data: [{ event_id: 'ev-1' }], error: null };
		tableResults.agenda_events = {
			data: [
				{
					start_date: '2026-09-07',
					start_time: '10:00:00',
					end_time: '11:00:00',
					is_all_day: false,
				},
			],
			error: null,
		};
		tableResults.trial_lessons = { data: [], error: null };
		tableResults.lesson_agreements = { data: [], error: null };
		const response = await checkTeacherSlotConflictResponse(admin, {
			teacherUserId: 'tea-1',
			scheduledDate: '2026-09-07',
			scheduledStartTime: '10:00:00',
			endTime: '10:30',
		});
		expect(response?.status).toBe(409);
		expect(await response?.json()).toEqual({
			error: 'Dit tijdslot is niet meer beschikbaar',
			code: 'slot_unavailable',
		});
	});

	it('returns 500 when conflict lookup fails', async () => {
		tableResults.agenda_participants = { data: null, error: { message: 'db error' } };
		tableResults.trial_lessons = { data: [], error: null };
		tableResults.lesson_agreements = { data: [], error: null };
		const response = await checkTeacherSlotConflictResponse(admin, {
			teacherUserId: 'tea-1',
			scheduledDate: '2026-09-07',
			scheduledStartTime: '10:00:00',
			endTime: '10:30',
		});
		expect(response?.status).toBe(500);
	});
});
