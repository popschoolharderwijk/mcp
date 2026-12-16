import { describe, expect, it } from 'bun:test';
import {
	buildAgreementWizardUrl,
	buildSignupRequestsPaginatedRpcParams,
	mapSignupRequestBaseRow,
	mapSignupRequestsPaginatedResponse,
	resolveSignupRequestsStatusFilterParam,
	shouldSkipAgreementWizard,
} from '../../../src/lib/signup-requests/signupRequestsPageHelpers';

describe('signupRequestsPageHelpers', () => {
	it('builds agreement wizard url with optional option id', () => {
		expect(
			buildAgreementWizardUrl({
				requestId: 'req-1',
				studentUserId: 'student-1',
				lessonTypeId: 'lt-1',
				lessonTypeOptionId: 'opt-1',
			}),
		).toBe('/agreements/new?fromRequest=req-1&studentUserId=student-1&lessonTypeId=lt-1&optionId=opt-1');
		expect(
			buildAgreementWizardUrl({
				requestId: 'req-1',
				studentUserId: 'student-1',
				lessonTypeId: 'lt-1',
				lessonTypeOptionId: null,
			}),
		).toBe('/agreements/new?fromRequest=req-1&studentUserId=student-1&lessonTypeId=lt-1');
	});

	it('skips wizard only for group lessons with a group id', () => {
		expect(shouldSkipAgreementWizard(true, 'group-1')).toBe(true);
		expect(shouldSkipAgreementWizard(true, null)).toBe(false);
		expect(shouldSkipAgreementWizard(false, 'group-1')).toBe(false);
	});

	it('maps base signup request row from relations', () => {
		const mapped = mapSignupRequestBaseRow({
			id: 'req-1',
			lesson_types: {
				id: 'lt-1',
				name: 'Piano',
				is_group_lesson: true,
			},
			lesson_groups: { id: 'g-1', name: 'Groep A' },
		} as never);
		expect(mapped.lesson_type_name).toBe('Piano');
		expect(mapped.lesson_group_name).toBe('Groep A');
		expect(mapped.is_group_lesson).toBe(true);
		expect(mapped.option_label).toBeNull();
		expect(mapped.trial_scheduled_date).toBeNull();
		expect(mapped.applicant).toBeNull();
	});

	it('unwraps array relations when mapping base row', () => {
		const mapped = mapSignupRequestBaseRow({
			id: 'req-2',
			lesson_types: [{ id: 'lt-2', name: 'Gitaar', is_group_lesson: false }],
			lesson_groups: null,
		} as never);
		expect(mapped.lesson_type_name).toBe('Gitaar');
		expect(mapped.lesson_group_name).toBeNull();
		expect(mapped.is_group_lesson).toBe(false);
	});

	it('maps RPC rows without confirmation token columns to null tokens', () => {
		const mapped = mapSignupRequestBaseRow({
			id: 'req-3',
			lesson_types: { id: 'lt-3', name: 'Drums', is_group_lesson: false },
			lesson_groups: null,
		} as never);
		expect(mapped.confirmation_token_hash).toBeNull();
		expect(mapped.confirmation_expires_at).toBeNull();
	});

	it('keeps All status as null and defaults only when filter key is missing', () => {
		expect(resolveSignupRequestsStatusFilterParam(undefined)).toBe('open');
		expect(resolveSignupRequestsStatusFilterParam(null)).toBeNull();
		expect(resolveSignupRequestsStatusFilterParam('pending')).toBe('pending');
	});

	it('builds paginated RPC params with empty search omitted and default sort direction', () => {
		expect(
			buildSignupRequestsPaginatedRpcParams({
				limit: 20,
				offset: 40,
				search: '',
				status: null,
				view: 'trials',
				sortColumn: null,
				sortDirection: null,
			}),
		).toEqual({
			p_limit: 20,
			p_offset: 40,
			p_search: undefined,
			p_status: undefined,
			p_view: 'trials',
			p_sort_column: undefined,
			p_sort_direction: 'desc',
		});
	});

	it('maps paginated RPC payload to base rows and total count', () => {
		const mapped = mapSignupRequestsPaginatedResponse({
			data: [
				{
					id: 'req-4',
					lesson_type_id: 'lt-4',
					lesson_type_option_id: null,
					lesson_group_id: null,
					first_name: 'Ada',
					last_name: 'Lovelace',
					email: 'ada@example.com',
					phone_number: null,
					date_of_birth: '2010-01-01',
					parent_name: null,
					parent_email: null,
					parent_phone_number: null,
					notes: null,
					status: 'pending',
					student_decision_at: null,
					created_agreement_id: null,
					signup_source: null,
					processed_by: null,
					processed_at: null,
					created_at: '2026-01-01T00:00:00Z',
					updated_at: '2026-01-01T00:00:00Z',
					created_by: null,
					updated_by: null,
					lesson_types: { id: 'lt-4', name: 'Piano', is_group_lesson: false },
					lesson_groups: null,
				},
			],
			total_count: 42,
			limit: 20,
			offset: 0,
		});
		expect(mapped.totalCount).toBe(42);
		expect(mapped.rows).toHaveLength(1);
		expect(mapped.rows[0]?.lesson_type_name).toBe('Piano');
		expect(mapped.rows[0]?.confirmation_token_hash).toBeNull();
	});
});
