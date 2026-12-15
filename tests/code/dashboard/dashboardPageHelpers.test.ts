import { describe, expect, it } from 'bun:test';
import { NAV_LABELS } from '../../../src/config/nav-items';
import { fetchProfileFirstName, studentDashboardPanelModel } from '../../../src/lib/dashboard/dashboardPageHelpers';
import type { StudentDashboardData } from '../../../src/lib/dashboard/studentDashboardHelpers';
import { SIGNUP_REQUEST_STATUS_LABELS } from '../../../src/lib/signup-requests/signupRequestStatuses';

describe('fetchProfileFirstName', () => {
	it('returns null when no profile row exists', async () => {
		expect(await fetchProfileFirstName(async () => null)).toBeNull();
	});

	it('returns null when first_name is empty', async () => {
		expect(await fetchProfileFirstName(async () => ({ first_name: null }))).toBeNull();
		expect(await fetchProfileFirstName(async () => ({ first_name: '' }))).toBeNull();
	});

	it('returns the loaded first name', async () => {
		expect(await fetchProfileFirstName(async () => ({ first_name: 'Ada' }))).toBe('Ada');
	});
});

describe('studentDashboardPanelModel', () => {
	it('returns empty lists without dashboard data', () => {
		expect(studentDashboardPanelModel(null)).toEqual({ items: [] });
	});

	it('maps stats when data exists', () => {
		const studentDashboard: StudentDashboardData = {
			stats: {
				activeAgreements: 1,
				inactiveAgreements: 1,
				trialCount: 1,
				trialStatus: 'trial_scheduled',
			},
		};

		expect(studentDashboardPanelModel(studentDashboard)).toEqual({
			items: [
				{
					key: 'agreements',
					title: NAV_LABELS.agreements,
					value: 1,
					href: '/agreements',
					description: '1 inactief',
				},
				{
					key: 'myTrial',
					title: NAV_LABELS.myTrial,
					value: 1,
					href: '/my-trial',
					description: SIGNUP_REQUEST_STATUS_LABELS.trial_scheduled,
				},
			],
		});
	});
});
