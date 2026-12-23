import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { SignupRequestRowBase } from '../../../src/lib/signup-requests/signupRequestsPageHelpers';

const toastMessages: string[] = [];
const updates: { table: string; payload: unknown; id: string }[] = [];
let updateError: { message: string } | null = null;

mock.module('sonner', () => ({
	toast: {
		error: (message: string) => {
			toastMessages.push(message);
		},
		success: () => {},
	},
}));

mock.module('../../../src/integrations/supabase/client', () => ({
	supabase: {
		auth: {
			getUser: async () => ({ data: { user: { id: 'staff-1' } }, error: null }),
		},
		from: (table: string) => ({
			update: (payload: unknown) => ({
				eq: async (_col: string, id: string) => {
					updates.push({ table, payload, id });
					return { error: updateError };
				},
			}),
		}),
	},
}));

mock.module('@/integrations/supabase/client', () => ({
	supabase: {
		auth: {
			getUser: async () => ({ data: { user: { id: 'staff-1' } }, error: null }),
		},
		from: (table: string) => ({
			update: (payload: unknown) => ({
				eq: async (_col: string, id: string) => {
					updates.push({ table, payload, id });
					return { error: updateError };
				},
			}),
		}),
	},
}));

function mockRow(overrides: Partial<SignupRequestRowBase> = {}): SignupRequestRowBase {
	return {
		id: 'req-1',
		first_name: 'Anna',
		last_name: 'Bakker',
		email: 'anna@example.com',
		phone_number: null,
		parent_name: null,
		parent_email: null,
		parent_phone_number: null,
		date_of_birth: '2010-05-01',
		notes: null,
		status: 'trial_scheduled',
		created_at: '2026-01-01T00:00:00Z',
		updated_at: '2026-01-01T00:00:00Z',
		processed_at: null,
		processed_by: null,
		created_by: null,
		updated_by: null,
		created_agreement_id: null,
		confirmation_token_hash: null,
		confirmation_expires_at: null,
		lesson_type_id: 'lt-1',
		lesson_form_id: 'off-1',
		lesson_form_option_id: null,
		scheduled_class_id: null,
		lesson_type_name: 'Piano',
		lesson_form_name: 'Privé',
		signup_policy: 'staff_assigned',
		payment_mode: 'subscription',
		scheduled_class_label: null,
		option_label: null,
		student_decision_at: null,
		trial_id: 'trial-1',
		trial_scheduled_date: '2026-03-01',
		trial_scheduled_time: '14:00:00',
		trial_duration_minutes: 30,
		trial_teacher: {
			user_id: 'tea-1',
			first_name: 'Docent',
			last_name: null,
			email: 'docent@example.com',
			avatar_url: null,
		},
		trial_given_at: null,
		trial_cancelled_at: null,
		trial_room_name: null,
		applicant: null,
		signup_source: null,
		...overrides,
	} as SignupRequestRowBase;
}

describe('rejectSignupRequest', () => {
	let rejectSignupRequest: typeof import('../../../src/lib/signup-requests/signupRequestsPageControllerHelpers').rejectSignupRequest;

	beforeEach(async () => {
		toastMessages.length = 0;
		updates.length = 0;
		updateError = null;
		({ rejectSignupRequest } = await import(
			'../../../src/lib/signup-requests/signupRequestsPageControllerHelpers'
		));
	});

	it('cancels an active trial before marking the signup rejected', async () => {
		await rejectSignupRequest(mockRow());
		expect(updates).toEqual([
			{
				table: 'trial_lessons',
				payload: { cancelled_at: expect.any(String) },
				id: 'trial-1',
			},
			{
				table: 'lesson_signup_requests',
				payload: {
					status: 'rejected',
					processed_at: expect.any(String),
					processed_by: 'staff-1',
				},
				id: 'req-1',
			},
		]);
	});

	it('rejects a given trial signup without cancelling the trial', async () => {
		await rejectSignupRequest(mockRow({ status: 'trial_given', trial_given_at: '2026-03-02T10:00:00Z' }));
		expect(updates).toEqual([
			{
				table: 'lesson_signup_requests',
				payload: {
					status: 'rejected',
					processed_at: expect.any(String),
					processed_by: 'staff-1',
				},
				id: 'req-1',
			},
		]);
	});

	it('throws when cancelling the linked trial fails', async () => {
		updateError = { message: 'cancel failed' };
		await expect(rejectSignupRequest(mockRow())).rejects.toEqual(updateError);
		expect(toastMessages).toEqual(['Kon gekoppelde proefles niet annuleren']);
		expect(updates).toHaveLength(1);
	});
});

describe('cancelSignupTrial and markSignupTrialGiven', () => {
	let cancelSignupTrial: typeof import('../../../src/lib/signup-requests/signupRequestsPageControllerHelpers').cancelSignupTrial;
	let markSignupTrialGiven: typeof import('../../../src/lib/signup-requests/signupRequestsPageControllerHelpers').markSignupTrialGiven;

	beforeEach(async () => {
		toastMessages.length = 0;
		updates.length = 0;
		updateError = null;
		({ cancelSignupTrial, markSignupTrialGiven } = await import(
			'../../../src/lib/signup-requests/signupRequestsPageControllerHelpers'
		));
	});

	it('cancels the active trial by setting cancelled_at', async () => {
		await cancelSignupTrial(mockRow());
		expect(updates).toEqual([
			{
				table: 'trial_lessons',
				payload: { cancelled_at: expect.any(String) },
				id: 'trial-1',
			},
		]);
	});

	it('marks the trial given by setting given_at', async () => {
		await markSignupTrialGiven(mockRow());
		expect(updates).toEqual([
			{
				table: 'trial_lessons',
				payload: { given_at: expect.any(String) },
				id: 'trial-1',
			},
		]);
	});
});
