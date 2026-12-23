import { beforeAll, describe, expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ResolvedStudentData } from '../../../supabase/functions/schedule-trial-lesson/types';

function baseResolved(overrides: Partial<ResolvedStudentData> = {}): ResolvedStudentData {
	return {
		signupReq: null,
		studentEmail: 'jan@test.nl',
		studentFirstName: 'Jan',
		studentLastName: 'Leerling',
		studentPhone: null,
		studentDob: null,
		parentName: null,
		parentEmail: null,
		parentPhone: null,
		lessonTypeId: 'lt-1',
		lessonFormId: 'off-1',
		lessonFormOptionId: null,
		scheduledClassId: null,
		notes: null,
		...overrides,
	};
}

describe('resolveSignupRequestIdForTrial', () => {
	let resolveSignupRequestIdForTrial: typeof import('../../../supabase/functions/schedule-trial-lesson/createTrialSchedule').resolveSignupRequestIdForTrial;

	beforeAll(async () => {
		({ resolveSignupRequestIdForTrial } = await import(
			'../../../supabase/functions/schedule-trial-lesson/createTrialSchedule'
		));
	});

	it('returns 409 when the signup already has an active trial', async () => {
		const admin = {
			from: () => ({
				select: () => ({
					eq: () => ({
						is: () => ({
							maybeSingle: async () => ({ data: { id: 'trial-1' }, error: null }),
						}),
					}),
				}),
			}),
		} as unknown as SupabaseClient;

		const result = await resolveSignupRequestIdForTrial(
			admin,
			baseResolved({ signupReq: { id: 'req-1', status: 'pending' } as never }),
		);
		const failure = result as { ok: false; response: Response };
		expect(failure.ok).toBe(false);
		expect(failure.response.status).toBe(409);
		expect(await failure.response.json()).toEqual({
			error: 'Er is al een actieve proefles voor deze aanmelding',
		});
	});

	it('inserts a staff signup with trial_scheduled and notes for a loose trial', async () => {
		const inserts: unknown[] = [];
		const admin = {
			from: () => ({
				insert: (payload: unknown) => {
					inserts.push(payload);
					return {
						select: () => ({
							single: async () => ({ data: { id: 'req-loose-1' }, error: null }),
						}),
					};
				},
			}),
		} as unknown as SupabaseClient;

		const result = await resolveSignupRequestIdForTrial(
			admin,
			baseResolved({ notes: 'Wil maandag', studentDob: '2010-05-01' }),
		);
		expect(result).toEqual({ ok: true, signupRequestId: 'req-loose-1' });
		expect(inserts).toEqual([
			{
				lesson_type_id: 'lt-1',
				lesson_form_id: 'off-1',
				lesson_form_option_id: null,
				scheduled_class_id: null,
				first_name: 'Jan',
				last_name: 'Leerling',
				email: 'jan@test.nl',
				phone_number: null,
				date_of_birth: '2010-05-01',
				parent_name: null,
				parent_email: null,
				parent_phone_number: null,
				notes: 'Wil maandag',
				status: 'trial_scheduled',
				signup_source: 'staff',
			},
		]);
	});

	it('rejects a loose trial signup without date of birth', async () => {
		const admin = {
			from: () => ({
				insert: () => {
					throw new Error('insert should not run without date of birth');
				},
			}),
		} as unknown as SupabaseClient;

		const result = await resolveSignupRequestIdForTrial(admin, baseResolved({ notes: 'Wil maandag' }));
		const failure = result as { ok: false; response: Response };
		expect(failure.ok).toBe(false);
		expect(failure.response.status).toBe(400);
		expect(await failure.response.json()).toEqual({ error: 'Geboortedatum is verplicht' });
	});
});

describe('markSignupScheduled', () => {
	let markSignupScheduled: typeof import('../../../supabase/functions/schedule-trial-lesson/createTrialSchedule').markSignupScheduled;

	beforeAll(async () => {
		({ markSignupScheduled } = await import(
			'../../../supabase/functions/schedule-trial-lesson/createTrialSchedule'
		));
	});

	it('sets trial_scheduled and copies notes onto an existing signup', async () => {
		const updates: unknown[] = [];
		const admin = {
			from: () => ({
				update: (payload: unknown) => {
					updates.push(payload);
					return {
						eq: async () => ({ error: null }),
					};
				},
			}),
		} as unknown as SupabaseClient;

		await markSignupScheduled(admin, { id: 'req-1' }, 'Wil dinsdag');
		expect(updates).toEqual([{ status: 'trial_scheduled', notes: 'Wil dinsdag' }]);
	});

	it('leaves notes untouched when no trial notes were provided', async () => {
		const updates: unknown[] = [];
		const admin = {
			from: () => ({
				update: (payload: unknown) => {
					updates.push(payload);
					return {
						eq: async () => ({ error: null }),
					};
				},
			}),
		} as unknown as SupabaseClient;

		await markSignupScheduled(admin, { id: 'req-1' }, null);
		expect(updates).toEqual([{ status: 'trial_scheduled' }]);
	});
});

describe('rollbackLooseSignupIfNeeded', () => {
	let rollbackLooseSignupIfNeeded: typeof import('../../../supabase/functions/schedule-trial-lesson/createTrialSchedule').rollbackLooseSignupIfNeeded;

	beforeAll(async () => {
		({ rollbackLooseSignupIfNeeded } = await import(
			'../../../supabase/functions/schedule-trial-lesson/createTrialSchedule'
		));
	});

	it('deletes the loose signup when scheduling failed without an existing request', async () => {
		const deletes: string[] = [];
		const admin = {
			from: () => ({
				delete: () => ({
					eq: (_col: string, id: string) => {
						deletes.push(id);
						return Promise.resolve({ error: null });
					},
				}),
			}),
		} as unknown as SupabaseClient;

		await rollbackLooseSignupIfNeeded(admin, false, 'req-loose-1');
		expect(deletes).toEqual(['req-loose-1']);
	});

	it('keeps an existing signup when scheduling failed for a linked request', async () => {
		let deleted = false;
		const admin = {
			from: () => ({
				delete: () => {
					deleted = true;
					return { eq: async () => ({ error: null }) };
				},
			}),
		} as unknown as SupabaseClient;

		await rollbackLooseSignupIfNeeded(admin, true, 'req-1');
		expect(deleted).toBe(false);
	});
});

describe('createTrialScheduleOrRollbackLooseSignup', () => {
	let createTrialScheduleOrRollbackLooseSignup: typeof import('../../../supabase/functions/schedule-trial-lesson/createTrialSchedule').createTrialScheduleOrRollbackLooseSignup;

	beforeAll(async () => {
		({ createTrialScheduleOrRollbackLooseSignup } = await import(
			'../../../supabase/functions/schedule-trial-lesson/createTrialSchedule'
		));
	});

	it('rolls back a loose signup when the teacher slot is already taken', async () => {
		const deletes: string[] = [];
		const tableResults: Record<string, { data: unknown; error: null }> = {
			agenda_participants: { data: [{ event_id: 'ev-1' }], error: null },
			agenda_events: {
				data: [
					{
						start_date: '2026-09-07',
						end_date: '2026-09-07',
						start_time: '10:00:00',
						end_time: '11:00:00',
						is_all_day: false,
						recurring: false,
						recurring_frequency: null,
						recurring_end_date: null,
						source_type: 'manual',
						source_id: null,
					},
				],
				error: null,
			},
			trial_lessons: { data: [], error: null },
			scheduled_classes: { data: [], error: null },
		};
		const thenableResult = (table: string) => {
			const result = tableResults[table] ?? { data: [], error: null };
			const promise = Promise.resolve(result);
			return Object.assign(promise, {
				select: () => thenableResult(table),
				eq: () => thenableResult(table),
				in: () => thenableResult(table),
				lte: () => thenableResult(table),
			});
		};
		const admin = {
			from: (table: string) => {
				const queries: Record<string, unknown> = {
					lesson_signup_requests: {
						delete: () => ({
							eq: (_col: string, id: string) => {
								deletes.push(id);
								return Promise.resolve({ error: null });
							},
						}),
					},
				};
				return queries[table] ?? thenableResult(table);
			},
		} as unknown as SupabaseClient;

		const result = await createTrialScheduleOrRollbackLooseSignup(
			admin,
			{
				teacher_user_id: 'tea-1',
				scheduled_date: '2026-09-07',
				scheduled_start_time: '10:00:00',
				duration_minutes: 30,
			},
			{
				signupRequestId: 'req-loose-1',
				studentUserId: 'stu-1',
				lessonTypeId: 'lt-1',
				lessonFormId: 'off-1',
				lessonFormOptionId: null,
				scheduledClassId: null,
				endTime: '10:30',
				studentFirstName: 'Jan',
				studentLastName: 'Leerling',
				createdByUserId: 'staff-1',
			},
			false,
		);

		const failure = result as { ok: false; response: Response };
		expect(failure.ok).toBe(false);
		expect(failure.response.status).toBe(409);
		expect(deletes).toEqual(['req-loose-1']);
	});
});
