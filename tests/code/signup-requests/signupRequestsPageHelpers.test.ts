import { describe, expect, it } from 'bun:test';
import {
	buildAgreementWizardUrl,
	buildSignupRequestsPaginatedRpcParams,
	mapSignupRequestBaseRow,
	resolveSignupRequestsStatusFilterParam,
	shouldSkipAgreementWizard,
} from '../../../src/lib/signup-requests/signupRequestsPageHelpers';

describe('signupRequestsPageHelpers', () => {
	it('builds agreement wizard url with offering, option, and class ids', () => {
		expect(
			buildAgreementWizardUrl({
				requestId: 'req-1',
				studentUserId: 'student-1',
				lessonTypeId: 'lt-1',
				lessonFormId: 'off-1',
				lessonFormOptionId: 'opt-1',
				scheduledClassId: 'cls-1',
			}),
		).toBe(
			'/agreements/new?fromRequest=req-1&studentUserId=student-1&lessonTypeId=lt-1&lessonFormId=off-1&optionId=opt-1&scheduledClassId=cls-1',
		);
		expect(
			buildAgreementWizardUrl({
				requestId: 'req-1',
				studentUserId: 'student-1',
				lessonTypeId: 'lt-1',
				lessonFormId: 'off-1',
				lessonFormOptionId: null,
				scheduledClassId: null,
			}),
		).toBe('/agreements/new?fromRequest=req-1&studentUserId=student-1&lessonTypeId=lt-1&lessonFormId=off-1');
	});

	it('skips the agreement wizard when approve already created an agreement', () => {
		expect(shouldSkipAgreementWizard('agr-1')).toBe(true);
		expect(shouldSkipAgreementWizard(null)).toBe(false);
		expect(shouldSkipAgreementWizard(undefined)).toBe(false);
	});

	it('maps base signup request row from relations', () => {
		const mapped = mapSignupRequestBaseRow({
			id: 'req-1',
			lesson_form_id: 'off-1',
			lesson_types: {
				id: 'lt-1',
				name: 'Piano',
			},
			lesson_forms: {
				id: 'off-1',
				name: 'Privé',
				signup_policy: 'staff_assigned',
				payment_mode: 'subscription',
			},
		} as never);
		expect(mapped.lesson_type_name).toBe('Piano');
		expect(mapped.lesson_form_name).toBe('Privé');
		expect(mapped.signup_policy).toBe('staff_assigned');
		expect(mapped.option_label).toBeNull();
		expect(mapped.scheduled_class_label).toBeNull();
		expect(mapped.trial_scheduled_date).toBeNull();
		expect(mapped.applicant).toBeNull();
	});

	it('unwraps array relations when mapping base row', () => {
		const mapped = mapSignupRequestBaseRow({
			id: 'req-2',
			lesson_types: [{ id: 'lt-2', name: 'Gitaar' }],
			lesson_forms: [{ id: 'off-2', name: 'Duo', signup_policy: 'join_class', payment_mode: 'subscription' }],
		} as never);
		expect(mapped.lesson_type_name).toBe('Gitaar');
		expect(mapped.lesson_form_name).toBe('Duo');
		expect(mapped.signup_policy).toBe('join_class');
	});

	it('maps RPC rows without confirmation token columns to null tokens', () => {
		const mapped = mapSignupRequestBaseRow({
			id: 'req-3',
			lesson_types: { id: 'lt-3', name: 'Drums' },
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
});
