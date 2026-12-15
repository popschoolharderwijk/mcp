import { describe, expect, it } from 'bun:test';
import { NAV_LABELS } from '../../../src/config/nav-items';
import {
	buildStudentDashboardStatItems,
	mapStudentDashboardQueryResults,
} from '../../../src/lib/dashboard/studentDashboardHelpers';
import { SIGNUP_REQUEST_STATUS_LABELS } from '../../../src/lib/signup-requests/signupRequestStatuses';
import type { LessonAgreementWithTeacher } from '../../../src/types/lesson-agreements';

const activeAgreement = { is_active: true } as LessonAgreementWithTeacher;
const inactiveAgreement = { is_active: false } as LessonAgreementWithTeacher;

describe('mapStudentDashboardQueryResults', () => {
	it('counts active and inactive agreements', () => {
		expect(
			mapStudentDashboardQueryResults({
				agreements: [activeAgreement, inactiveAgreement, activeAgreement],
				latestTrial: { signup_status: 'trial_scheduled' },
			}),
		).toEqual({
			stats: {
				activeAgreements: 2,
				inactiveAgreements: 1,
				trialCount: 1,
				trialStatus: 'trial_scheduled',
			},
		});
	});

	it('counts an open trial_given signup', () => {
		expect(
			mapStudentDashboardQueryResults({
				agreements: [],
				latestTrial: { signup_status: 'trial_given' },
			}).stats.trialCount,
		).toBe(1);
	});

	it('counts zero trials without a trial row', () => {
		expect(
			mapStudentDashboardQueryResults({
				agreements: [],
				latestTrial: null,
			}).stats.trialCount,
		).toBe(0);
	});

	it('counts zero trials for closed and non-trial open signup statuses', () => {
		expect(
			mapStudentDashboardQueryResults({
				agreements: [],
				latestTrial: { signup_status: 'agreement_created' },
			}).stats.trialCount,
		).toBe(0);
		expect(
			mapStudentDashboardQueryResults({
				agreements: [],
				latestTrial: { signup_status: 'pending' },
			}).stats.trialCount,
		).toBe(0);
	});
});

describe('buildStudentDashboardStatItems', () => {
	it('builds agreement and trial stat cards', () => {
		expect(
			buildStudentDashboardStatItems({
				activeAgreements: 2,
				inactiveAgreements: 1,
				trialCount: 1,
				trialStatus: 'trial_scheduled',
			}),
		).toEqual([
			{
				key: 'agreements',
				title: NAV_LABELS.agreements,
				value: 2,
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
		]);
	});
});
