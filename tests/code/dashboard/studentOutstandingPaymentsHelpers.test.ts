import { describe, expect, it } from 'bun:test';
import {
	mapStudentOutstandingPayments,
	type StudentOutstandingPaymentSource,
} from '../../../src/lib/dashboard/studentOutstandingPaymentsHelpers';

const TODAY = '2026-03-15';

function source(
	overrides: Partial<StudentOutstandingPaymentSource> & Pick<StudentOutstandingPaymentSource, 'id'>,
): StudentOutstandingPaymentSource {
	return {
		is_active: true,
		start_date: '2026-09-01',
		end_date: null,
		scheduled_classes: { duration_minutes: 30, frequency: 'weekly' },
		stripe_schedule_id: null,
		lesson_types: { name: 'Gitaarles' },
		subscriptions: [],
		...overrides,
	};
}

describe('mapStudentOutstandingPayments', () => {
	it('keeps pending and canceled rows with lesson type and period summary', () => {
		expect(
			mapStudentOutstandingPayments(
				[
					source({ id: 'pending-1' }),
					source({
						id: 'active-1',
						stripe_schedule_id: 'sched_1',
						subscriptions: [
							{ status: 'active', stripe_schedule_id: 'sched_1', stripe_subscription_id: 'sub_1' },
						],
					}),
					source({
						id: 'canceled-1',
						lesson_types: { name: 'Piano' },
						scheduled_classes: { duration_minutes: 45, frequency: 'biweekly' },
						start_date: '2026-01-10',
						end_date: '2026-12-20',
						subscriptions: [
							{ status: 'canceled', stripe_schedule_id: null, stripe_subscription_id: 'sub_old' },
						],
					}),
					source({ id: 'closed-1', is_active: false, end_date: '2026-01-01' }),
				],
				TODAY,
			),
		).toEqual([
			{
				lesson_agreement_id: 'pending-1',
				summary: 'Gitaarles · 30 min · Wekelijks · Doorlopend vanaf 01-09-2026',
				lifecycle_status: 'pending',
			},
			{
				lesson_agreement_id: 'canceled-1',
				summary: 'Piano · 45 min · Tweewekelijks · 10-01-2026 t/m 20-12-2026',
				lifecycle_status: 'canceled',
			},
		]);
	});
});
