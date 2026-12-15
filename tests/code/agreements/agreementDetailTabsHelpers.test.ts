import { describe, expect, it } from 'bun:test';
import {
	buildAgreementDetailTabItems,
	parseAgreementDetailTab,
	resolveAgreementAgendaFocusUserId,
	resolveAgreementDetailAccess,
	resolveAgreementDetailAgendaFocusUserId,
	resolveAgreementDetailPageAccess,
	resolveAgreementDetailTabRedirect,
	resolveAgreementDetailTabRedirectIfReady,
	resolveAgreementDetailTabRoute,
	resolveCurrentAgreementForDetailRoute,
} from '../../../src/lib/agreements/agreementDetailTabsHelpers';

describe('agreement detail tabs and access', () => {
	it('parses and routes agreement detail tabs', () => {
		expect(parseAgreementDetailTab(undefined)).toBe('overview');
		expect(parseAgreementDetailTab('nope')).toBe('overview');
		expect(resolveAgreementDetailTabRoute('agr-1', 'overview')).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRoute('agr-1', 'stripe')).toBe('/agreements/agr-1/stripe');
		expect(resolveAgreementDetailTabRoute('agr-1', 'manage')).toBe('/agreements/agr-1/manage');
	});

	it('redirects forbidden or non-canonical tab paths', () => {
		const staff = { canViewStripe: true, canShowManageTab: true };
		const student = { canViewStripe: true, canShowManageTab: true };
		const teacher = { canViewStripe: false, canShowManageTab: false };

		expect(resolveAgreementDetailTabRedirect('agr-1', undefined, staff)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'stripe', staff)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'manage', student)).toBeNull();
		expect(resolveAgreementDetailTabRedirect('agr-1', 'stripe', teacher)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'manage', teacher)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'overview', staff)).toBe('/agreements/agr-1');
		expect(resolveAgreementDetailTabRedirect('agr-1', 'unknown', staff)).toBe('/agreements/agr-1');
	});

	it('builds tab items from stripe and manage capabilities', () => {
		expect(
			buildAgreementDetailTabItems({ canViewStripe: true, canShowManageTab: true }).map((item) => item.value),
		).toEqual(['overview', 'stripe', 'manage']);
		expect(
			buildAgreementDetailTabItems({ canViewStripe: true, canShowManageTab: false }).map((item) => item.value),
		).toEqual(['overview', 'stripe']);
		expect(
			buildAgreementDetailTabItems({ canViewStripe: false, canShowManageTab: false }).map((item) => item.value),
		).toEqual(['overview']);
	});

	it('gives privileged viewers full access including staff stripe actions', () => {
		expect(
			resolveAgreementDetailAccess({
				isPrivileged: true,
				viewerUserId: 'staff-1',
				studentUserId: 'stu-1',
				isActive: true,
				cancellationRequestedAt: null,
				commitmentEnd: '2027-01-31',
			}),
		).toEqual({
			canViewStripe: true,
			canCancel: true,
			canDelete: true,
			canEditAgreement: true,
			canShowManageTab: true,
			allowStaffStripeActions: true,
			teacherInteractive: true,
		});
	});

	it('lets the agreement student cancel and view stripe without delete', () => {
		expect(
			resolveAgreementDetailAccess({
				isPrivileged: false,
				viewerUserId: 'stu-1',
				studentUserId: 'stu-1',
				isActive: true,
				cancellationRequestedAt: null,
				commitmentEnd: '2027-01-31',
			}),
		).toEqual({
			canViewStripe: true,
			canCancel: true,
			canDelete: false,
			canEditAgreement: false,
			canShowManageTab: true,
			allowStaffStripeActions: false,
			teacherInteractive: false,
		});
	});

	it('hides student manage after cancel and blocks teacher manage and stripe', () => {
		expect(
			resolveAgreementDetailAccess({
				isPrivileged: false,
				viewerUserId: 'stu-1',
				studentUserId: 'stu-1',
				isActive: true,
				cancellationRequestedAt: '2026-06-01T00:00:00Z',
				commitmentEnd: '2027-01-31',
			}).canShowManageTab,
		).toBe(false);

		expect(
			resolveAgreementDetailAccess({
				isPrivileged: false,
				viewerUserId: 'tea-1',
				studentUserId: 'stu-1',
				isActive: true,
				cancellationRequestedAt: null,
				commitmentEnd: '2027-01-31',
			}),
		).toEqual({
			canViewStripe: false,
			canCancel: false,
			canDelete: false,
			canEditAgreement: false,
			canShowManageTab: false,
			allowStaffStripeActions: false,
			teacherInteractive: false,
		});
	});

	it('clears a stale agreement when the route id no longer matches', () => {
		expect(resolveCurrentAgreementForDetailRoute({ id: 'agr-1' }, 'agr-1')).toEqual({ id: 'agr-1' });
		expect(resolveCurrentAgreementForDetailRoute({ id: 'agr-1' }, 'agr-2')).toBeNull();
		expect(resolveCurrentAgreementForDetailRoute(null, 'agr-1')).toBeNull();
		expect(resolveCurrentAgreementForDetailRoute({ id: 'agr-1' }, undefined)).toBeNull();
	});

	it('returns empty access until the current agreement is available', () => {
		expect(
			resolveAgreementDetailPageAccess({
				agreement: null,
				isPrivileged: true,
				viewerUserId: 'staff-1',
			}),
		).toEqual({
			canViewStripe: false,
			canCancel: false,
			canDelete: false,
			canEditAgreement: false,
			canShowManageTab: false,
			allowStaffStripeActions: false,
			teacherInteractive: false,
		});
		expect(
			resolveAgreementDetailPageAccess({
				agreement: {
					student_user_id: 'stu-1',
					is_active: true,
					cancellation_requested_at: null,
					commitment_end: '2027-01-31',
				},
				isPrivileged: true,
				viewerUserId: 'staff-1',
			}).canDelete,
		).toBe(true);
	});

	it('skips tab redirects while auth is loading or the agreement is missing', () => {
		const access = { canViewStripe: false, canShowManageTab: false };
		expect(
			resolveAgreementDetailTabRedirectIfReady({
				agreementId: 'agr-1',
				authLoading: true,
				agreement: { id: 'agr-1' },
				tabParam: 'stripe',
				access,
			}),
		).toBeNull();
		expect(
			resolveAgreementDetailTabRedirectIfReady({
				agreementId: 'agr-1',
				authLoading: false,
				agreement: null,
				tabParam: 'stripe',
				access,
			}),
		).toBeNull();
		expect(
			resolveAgreementDetailTabRedirectIfReady({
				agreementId: 'agr-1',
				authLoading: false,
				agreement: { id: 'agr-1' },
				tabParam: 'stripe',
				access,
			}),
		).toBe('/agreements/agr-1');
	});

	it('resolves agenda focus only when an agreement is present', () => {
		expect(
			resolveAgreementDetailAgendaFocusUserId({
				agreement: null,
				isPrivileged: true,
				viewerUserId: 'staff-1',
			}),
		).toBeNull();
		expect(
			resolveAgreementDetailAgendaFocusUserId({
				agreement: { student_user_id: 'stu-1', teacher_user_id: 'tea-1' },
				isPrivileged: true,
				viewerUserId: 'staff-1',
			}),
		).toBe('tea-1');
	});

	it('resolves agenda focus user by viewer role', () => {
		expect(
			resolveAgreementAgendaFocusUserId({
				isPrivileged: true,
				viewerUserId: 'staff-1',
				studentUserId: 'stu-1',
				teacherUserId: 'tea-1',
			}),
		).toBe('tea-1');
		expect(
			resolveAgreementAgendaFocusUserId({
				isPrivileged: false,
				viewerUserId: 'stu-1',
				studentUserId: 'stu-1',
				teacherUserId: 'tea-1',
			}),
		).toBe('stu-1');
		expect(
			resolveAgreementAgendaFocusUserId({
				isPrivileged: false,
				viewerUserId: 'tea-1',
				studentUserId: 'stu-1',
				teacherUserId: 'tea-1',
			}),
		).toBe('tea-1');
		expect(
			resolveAgreementAgendaFocusUserId({
				isPrivileged: false,
				viewerUserId: 'other',
				studentUserId: 'stu-1',
				teacherUserId: 'tea-1',
			}),
		).toBeNull();
	});
});
