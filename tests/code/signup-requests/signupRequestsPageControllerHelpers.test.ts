import { beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NavigateFunction } from 'react-router-dom';
import {
	applySignupRequestsPageLoadResult,
	processSignupRequest,
	resolveSelectedSignupRequestAfterRows,
} from '../../../src/lib/signup-requests/signupRequestsPageControllerHelpers';
import type { SignupRequestRowBase } from '../../../src/lib/signup-requests/signupRequestsPageHelpers';

let invokeResult: { data: unknown; error: { message: string } | null } = { data: null, error: null };

mock.module('sonner', () => ({
	toast: {
		error: () => {},
		success: () => {},
	},
}));

mock.module('../../../src/integrations/supabase/client', () => ({
	supabase: {
		functions: {
			invoke: async () => invokeResult,
		},
	},
}));

mock.module('@/integrations/supabase/client', () => ({
	supabase: {
		functions: {
			invoke: async () => invokeResult,
		},
	},
}));

function mockSignupRequestRow(overrides: Partial<SignupRequestRowBase> = {}): SignupRequestRowBase {
	return {
		id: 'req-1',
		first_name: 'Anna',
		last_name: 'Bakker',
		email: 'anna@example.com',
		phone_number: '0612345678',
		parent_name: null,
		parent_email: null,
		parent_phone_number: null,
		date_of_birth: '2010-05-01',
		notes: null,
		status: 'pending',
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
		lesson_form_option_id: 'opt-1',
		scheduled_class_id: null,
		lesson_type_name: 'Piano',
		lesson_form_name: 'Privé',
		signup_policy: 'staff_assigned',
		payment_mode: 'subscription',
		scheduled_class_label: null,
		option_label: null,
		student_decision_at: null,
		trial_id: null,
		trial_scheduled_date: null,
		trial_scheduled_time: null,
		trial_duration_minutes: null,
		trial_teacher: null,
		trial_agenda_event_id: null,
		trial_given_at: null,
		trial_cancelled_at: null,
		trial_room_name: null,
		signup_source: null,
		...overrides,
		applicant: overrides.applicant ?? null,
	};
}

const row = mockSignupRequestRow();

describe('processSignupRequest', () => {
	const navigateCalls: string[] = [];
	const recordNavigate: NavigateFunction = (to) => {
		navigateCalls.push(typeof to === 'string' ? to : String(to));
	};

	beforeEach(() => {
		invokeResult = { data: null, error: null };
		navigateCalls.length = 0;
	});

	it('shows invoke error message when invoke fails', async () => {
		invokeResult = { data: null, error: { message: 'Network error' } };
		let reloaded = false;
		await processSignupRequest({
			row,
			navigate: recordNavigate,
			reload: () => {
				reloaded = true;
			},
		});
		expect(navigateCalls).toEqual([]);
		expect(reloaded).toBe(false);
	});

	it('shows response error when invoke succeeds with error payload', async () => {
		invokeResult = { data: { error: 'Invalid request' }, error: null };
		await processSignupRequest({
			row,
			navigate: recordNavigate,
			reload: () => {},
		});
		expect(navigateCalls).toEqual([]);
	});

	it('reloads page when approve already created an agreement', async () => {
		invokeResult = { data: { student_user_id: 'user-1', created_agreement_id: 'agr-1' }, error: null };
		let reloaded = false;
		await processSignupRequest({
			row: mockSignupRequestRow({ scheduled_class_id: 'cls-1', signup_policy: 'join_class' }),
			navigate: recordNavigate,
			reload: () => {
				reloaded = true;
			},
		});
		expect(reloaded).toBe(true);
		expect(navigateCalls).toEqual([]);
	});

	it('navigates to agreement wizard on successful approve', async () => {
		invokeResult = { data: { student_user_id: 'user-1' }, error: null };
		await processSignupRequest({
			row,
			navigate: recordNavigate,
			reload: () => {},
		});
		expect(navigateCalls).toEqual([
			'/agreements/new?fromRequest=req-1&studentUserId=user-1&lessonTypeId=lt-1&lessonFormId=off-1&optionId=opt-1',
		]);
	});
});

describe('resolveSelectedSignupRequestAfterRows', () => {
	it('keeps the dialog closed when nothing was selected', () => {
		expect(resolveSelectedSignupRequestAfterRows(null, [mockSignupRequestRow()])).toBeNull();
	});

	it('replaces the selected row with the refreshed copy', () => {
		const prev = mockSignupRequestRow({ id: 'req-1', notes: 'old' });
		const next = mockSignupRequestRow({ id: 'req-1', notes: 'new' });
		expect(resolveSelectedSignupRequestAfterRows(prev, [next])).toEqual(next);
	});

	it('keeps off-page selection when the current page does not include the row', () => {
		const prev = mockSignupRequestRow({ id: 'req-1', notes: 'selected' });
		expect(resolveSelectedSignupRequestAfterRows(prev, [mockSignupRequestRow({ id: 'req-2' })])).toEqual(prev);
	});
});

describe('applySignupRequestsPageLoadResult', () => {
	it('ignores stale responses and applies successful page loads', () => {
		const rows = [mockSignupRequestRow({ id: 'req-1' })];
		const applied: SignupRequestRowBase[][] = [];
		let totalCount = 0;
		let loading = true;

		applySignupRequestsPageLoadResult({ kind: 'success', rows, totalCount: 3 }, 1, 2, false, {
			setRows: () => {},
			setTotalCount: () => {},
			setLoading: () => {},
			onRowsApplied: () => {},
		});
		expect(totalCount).toBe(0);

		applySignupRequestsPageLoadResult({ kind: 'success', rows, totalCount: 3 }, 2, 2, false, {
			setRows: (next) => {
				applied.push(next);
			},
			setTotalCount: (count) => {
				totalCount = count;
			},
			setLoading: (value) => {
				loading = value;
			},
			onRowsApplied: (next) => {
				applied.push(next);
			},
		});
		expect(totalCount).toBe(3);
		expect(loading).toBe(false);
		expect(applied).toEqual([rows, rows]);
	});

	it('clears loading on error unless quiet', () => {
		let loading = true;
		applySignupRequestsPageLoadResult({ kind: 'error' }, 1, 1, true, {
			setRows: () => {},
			setTotalCount: () => {},
			setLoading: (value) => {
				loading = value;
			},
			onRowsApplied: () => {},
		});
		expect(loading).toBe(true);

		applySignupRequestsPageLoadResult({ kind: 'error' }, 1, 1, false, {
			setRows: () => {},
			setTotalCount: () => {},
			setLoading: (value) => {
				loading = value;
			},
			onRowsApplied: () => {},
		});
		expect(loading).toBe(false);
	});
});
