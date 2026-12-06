import type { LessonAgreement } from '@/components/students/LessonAgreementItem';
import { NAV_LABELS } from '@/config/nav-items';
import { type DashboardStatItem, inactiveCountDescription } from '@/lib/dashboard/dashboardStatsGridHelpers';
import {
	isOpenSignupRequestStatus,
	SIGNUP_REQUEST_STATUS_LABELS,
	type SignupRequestStatus,
} from '@/lib/signup-requests/signupRequestStatuses';

export const STUDENT_DASHBOARD_STAT_COUNT = 2;
const DASHBOARD_LIST_LIMIT = 5;

interface StudentDashboardStats {
	activeAgreements: number;
	inactiveAgreements: number;
	trialCount: number;
	trialStatus: SignupRequestStatus | null;
}

export interface StudentDashboardData {
	stats: StudentDashboardStats;
	agreements: LessonAgreement[];
}

function countActiveAgreements(agreements: { is_active: boolean }[]): number {
	return agreements.filter((agreement) => agreement.is_active).length;
}

function resolveStudentTrialCount(status: SignupRequestStatus | null): number {
	if (!status) return 0;
	if (!isOpenSignupRequestStatus(status)) return 0;
	if (status === 'pending' || status === 'agreement_requested') return 0;
	return 1;
}

function trialStatusDescription(status: SignupRequestStatus | null): string | undefined {
	if (!status) return undefined;
	return SIGNUP_REQUEST_STATUS_LABELS[status];
}

function assembleStudentDashboardData(params: {
	agreements: LessonAgreement[];
	latestTrialStatus: SignupRequestStatus | null;
}): StudentDashboardData {
	const activeAgreements = countActiveAgreements(params.agreements);
	return {
		stats: {
			activeAgreements,
			inactiveAgreements: params.agreements.length - activeAgreements,
			trialCount: resolveStudentTrialCount(params.latestTrialStatus),
			trialStatus: params.latestTrialStatus,
		},
		agreements: params.agreements.slice(0, DASHBOARD_LIST_LIMIT),
	};
}

export function mapStudentDashboardQueryResults(params: {
	agreements: LessonAgreement[];
	latestTrial: { signup_status: SignupRequestStatus } | null;
}): StudentDashboardData {
	return assembleStudentDashboardData({
		agreements: params.agreements,
		latestTrialStatus: params.latestTrial?.signup_status ?? null,
	});
}

export function buildStudentDashboardStatItems(stats: StudentDashboardStats): DashboardStatItem[] {
	return [
		{
			key: 'agreements',
			title: NAV_LABELS.agreements,
			value: stats.activeAgreements,
			href: '/profile',
			description: inactiveCountDescription(stats.inactiveAgreements),
		},
		{
			key: 'myTrial',
			title: NAV_LABELS.myTrial,
			value: stats.trialCount,
			href: '/my-trial',
			description: trialStatusDescription(stats.trialStatus),
		},
	];
}
