import { beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { NavigateFunction } from 'react-router-dom';
import type { SlotWithStatus } from '../../../src/lib/agreementSlots';
import type { WizardSaveForm } from '../../../src/lib/agreements/wizardSaveHelpers';

const toastMessages: { type: 'error' | 'success' | 'warning'; message: string }[] = [];

mock.module('sonner', () => ({
	toast: {
		error: (message: string) => {
			toastMessages.push({ type: 'error', message });
		},
		success: (message: string) => {
			toastMessages.push({ type: 'success', message });
		},
		warning: (message: string) => {
			toastMessages.push({ type: 'warning', message });
		},
	},
}));

type TableResult = { data?: unknown; error?: { message: string } | null; count?: number };

const recordedCalls: { table: string; op: 'insert' | 'update' | 'select' | 'delete'; payload: unknown }[] = [];
let tableResults: Record<string, TableResult> = {};
let agreementInsertCount = 0;
let failAgreementInsertOn = 0;

const classRow = {
	id: 'cls-new',
	lesson_form_option_id: 'opt-1',
	lesson_type_id: 'lt-1',
	price_youth_cents: 2000,
	price_adult_cents: 2500,
	min_participants: 1,
	class_status: 'forming',
	start_date: '2026-09-01',
};

function agreementInsertResult(): TableResult {
	if (failAgreementInsertOn === agreementInsertCount) {
		return { data: null, error: { message: 'duplicate key unique violation' } };
	}
	return { data: { id: `agr-${agreementInsertCount}` }, error: null };
}

function defaultTableResult(table: string, op: 'insert' | 'update' | 'select'): TableResult {
	if (table === 'scheduled_classes') return { data: classRow, error: null };
	if (table === 'lesson_agreements' && op === 'insert') return agreementInsertResult();
	if (table === 'lesson_agreements' && op === 'select') {
		return { data: [{ id: 'agr-new', start_date: '2026-09-01', end_date: null }], error: null };
	}
	if (table === 'lesson_forms') return { data: { max_participants: 1 }, error: null };
	if (table === 'lesson_form_options') return { data: { id: 'opt-1' }, error: null };
	return { data: null, error: null };
}

function resolveTableResult(table: string, op: 'insert' | 'update' | 'select'): TableResult {
	return tableResults[`${table}:${op}`] ?? defaultTableResult(table, op);
}

function chain(table: string, op: 'insert' | 'update' | 'select', payload: unknown = null) {
	const result = resolveTableResult(table, op);
	const api = {
		select: () => chain(table, op === 'insert' || op === 'update' ? op : 'select', payload),
		eq: () => {
			if (op === 'update') recordedCalls.push({ table, op, payload });
			const promise = Promise.resolve(result);
			return Object.assign(promise, {
				eq: () => promise,
				maybeSingle: () => Promise.resolve(result),
				single: () => Promise.resolve(result),
				select: () => chain(table, op, payload),
			});
		},
		maybeSingle: () => Promise.resolve(result),
		single: () => Promise.resolve(result),
	};
	if (op === 'insert') {
		recordedCalls.push({ table, op, payload });
	}
	return api;
}

const supabaseMock = {
	from: (table: string) => ({
		select: (_cols?: string, opts?: { count?: string; head?: boolean }) => {
			if (opts?.head) {
				const headResult = Promise.resolve(
					tableResults[`${table}:select`] ?? { count: 1, data: null, error: null },
				);
				const headChain = {
					eq: () => headChain,
					lte: () => headChain,
					or: () => headResult,
				};
				return headChain;
			}
			return chain(table, 'select');
		},
		insert: (payload: unknown) => {
			if (table === 'lesson_agreements') {
				agreementInsertCount += 1;
			}
			return chain(table, 'insert', payload);
		},
		update: (payload: unknown) => chain(table, 'update', payload),
		delete: () => ({
			eq: (_column: string, value: unknown) => {
				recordedCalls.push({ table, op: 'delete', payload: value });
				return Promise.resolve({ error: null });
			},
			in: (_column: string, values: unknown) => {
				recordedCalls.push({ table, op: 'delete', payload: values });
				return Promise.resolve({ error: null });
			},
		}),
	}),
	auth: {
		getUser: async () => ({ data: { user: { id: 'staff-1' } }, error: null }),
	},
};

mock.module('../../../src/integrations/supabase/client', () => ({
	supabase: supabaseMock,
}));

mock.module('@/integrations/supabase/client', () => ({
	supabase: supabaseMock,
}));

mock.module('../../../src/lib/email/sendAgreementCreatedMails', () => ({
	sendAgreementCreatedMails: async () => ({ studentSent: true, teacherSent: true }),
}));

mock.module('@/lib/email/sendAgreementCreatedMails', () => ({
	sendAgreementCreatedMails: async () => ({ studentSent: true, teacherSent: true }),
}));

function freeSlot(overrides: Partial<SlotWithStatus> = {}): SlotWithStatus {
	return {
		day_of_week: 1,
		start_time: '09:00',
		end_time: '10:00',
		status: 'free',
		totalOccurrences: 10,
		occupiedOccurrences: 0,
		...overrides,
	};
}

function baseForm(overrides: Partial<WizardSaveForm> = {}): WizardSaveForm {
	return {
		studentUserId: 'stu-1',
		lessonTypeId: 'lt-1',
		lessonFormId: 'off-1',
		lessonFormOptionId: 'opt-1',
		scheduledClassId: null,
		teacherUserId: 'tea-1',
		slot: freeSlot(),
		roomId: null,
		partnerStudentUserId: null,
		selectedOptionSnapshot: {
			id: 'opt-1',
			duration_minutes: 45,
			frequency: 'weekly',
			price_youth_cents: 2000,
			price_adult_cents: 2500,
		},
		startDate: '2026-09-01',
		endDate: '2027-07-31',
		...overrides,
	};
}

describe('saveWizardAgreement', () => {
	let saveWizardAgreement: typeof import('../../../src/lib/agreements/wizardSaveHelpers').saveWizardAgreement;
	const navigateCalls: string[] = [];
	const recordNavigate: NavigateFunction = (to) => {
		navigateCalls.push(typeof to === 'string' ? to : String(to));
	};

	beforeAll(async () => {
		({ saveWizardAgreement } = await import('../../../src/lib/agreements/wizardSaveHelpers'));
	});

	beforeEach(() => {
		toastMessages.length = 0;
		recordedCalls.length = 0;
		tableResults = {};
		navigateCalls.length = 0;
		agreementInsertCount = 0;
		failAgreementInsertOn = 0;
	});

	it('returns false when required fields are missing', async () => {
		const result = await saveWizardAgreement({
			form: baseForm({ studentUserId: null }),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(navigateCalls).toHaveLength(0);
		expect(toastMessages).toEqual([{ type: 'error', message: 'Selecteer alle verplichte velden' }]);
	});

	it('returns false when the selected slot is occupied', async () => {
		const result = await saveWizardAgreement({
			form: baseForm({ slot: freeSlot({ status: 'occupied' }) }),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(toastMessages).toEqual([{ type: 'error', message: 'Selecteer alle verplichte velden' }]);
	});

	it('returns false when no offering option is selected', async () => {
		const result = await saveWizardAgreement({
			form: baseForm({ lessonFormOptionId: null, selectedOptionSnapshot: null }),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(toastMessages).toEqual([{ type: 'error', message: 'Selecteer alle verplichte velden' }]);
	});

	it('creates a scheduled class and navigates to agreements', async () => {
		const result = await saveWizardAgreement({
			form: baseForm(),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(true);
		expect(navigateCalls).toEqual(['/agreements']);
		expect(toastMessages).toEqual([{ type: 'success', message: 'Overeenkomst toegevoegd' }]);
		expect(recordedCalls.some((call) => call.table === 'scheduled_classes' && call.op === 'insert')).toBe(true);
		expect(recordedCalls.some((call) => call.table === 'lesson_agreements' && call.op === 'insert')).toBe(true);
	});

	it('navigates to signup requests after saving from a request', async () => {
		const result = await saveWizardAgreement({
			form: baseForm(),
			fromRequestId: 'req-1',
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(true);
		expect(navigateCalls).toEqual(['/signup-requests']);
	});

	it('navigates to returnTo trial-lessons when provided', async () => {
		const result = await saveWizardAgreement({
			form: baseForm(),
			fromRequestId: 'req-1',
			returnTo: '/trial-lessons',
			navigate: recordNavigate,
		});
		expect(result).toBe(true);
		expect(navigateCalls).toEqual(['/trial-lessons']);
		const signupUpdate = recordedCalls.find(
			(call) => call.table === 'lesson_signup_requests' && call.op === 'update',
		);
		expect(signupUpdate?.payload).toEqual(
			expect.objectContaining({
				status: 'agreement_created',
				created_agreement_id: 'agr-1',
			}),
		);
	});

	it('returns false when class insert fails', async () => {
		tableResults['scheduled_classes:insert'] = { data: null, error: { message: 'class failed' } };
		const result = await saveWizardAgreement({
			form: baseForm(),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(toastMessages).toEqual([{ type: 'error', message: 'class failed' }]);
	});

	it('returns false when agreement insert fails', async () => {
		failAgreementInsertOn = 1;
		const result = await saveWizardAgreement({
			form: baseForm(),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(toastMessages).toEqual([{ type: 'error', message: 'duplicate key unique violation' }]);
		expect(recordedCalls.some((call) => call.table === 'scheduled_classes' && call.op === 'delete')).toBe(true);
	});

	it('rolls back the first agreement and new class when the second student insert fails', async () => {
		failAgreementInsertOn = 2;
		const result = await saveWizardAgreement({
			form: baseForm({ studentUserIds: ['stu-1', 'stu-2'] }),
			fromRequestId: null,
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(agreementInsertCount).toBe(2);
		expect(recordedCalls).toContainEqual({ table: 'lesson_agreements', op: 'delete', payload: ['agr-1'] });
		expect(recordedCalls).toContainEqual({ table: 'scheduled_classes', op: 'delete', payload: 'cls-new' });
	});

	it('marks the signup request once when two students are seated', async () => {
		const result = await saveWizardAgreement({
			form: baseForm({ studentUserIds: ['stu-1', 'stu-2'] }),
			fromRequestId: 'req-1',
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(true);
		expect(
			recordedCalls.filter((call) => call.table === 'lesson_signup_requests' && call.op === 'update'),
		).toHaveLength(1);
	});

	it('returns false and skips navigate when marking the signup fails after save', async () => {
		tableResults['lesson_signup_requests:update'] = { data: null, error: { message: 'signup update failed' } };
		const result = await saveWizardAgreement({
			form: baseForm(),
			fromRequestId: 'req-1',
			returnTo: null,
			navigate: recordNavigate,
		});
		expect(result).toBe(false);
		expect(navigateCalls).toHaveLength(0);
		expect(toastMessages).toEqual([
			{ type: 'error', message: 'Overeenkomst gemaakt, maar aanmelding kon niet worden bijgewerkt' },
		]);
	});
});
