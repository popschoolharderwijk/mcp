import { describe, expect, it } from 'bun:test';
import {
	buildMandateRecipientSuggestions,
	type MandateStatusRow,
	mandateStatusRowToInviteTarget,
	resolveMandateInviteSeedEmail,
	resolveMandateLifecycleStatus,
	resolvePaymentInviteSentStatus,
} from '../../../src/lib/subscriptions/awaitingMandateHelpers';

describe('awaitingMandateHelpers', () => {
	it('maps agreement state onto pending, active, and canceled lifecycle buckets', () => {
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: null,
					stripeScheduleId: null,
					subscriptions: [],
				},
				'2026-10-30',
			),
		).toBe('pending');
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: '2026-09-01',
					stripeScheduleId: null,
					subscriptions: [],
				},
				'2026-10-30',
			),
		).toBeNull();
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: null,
					stripeScheduleId: 'sub_sched_1',
					subscriptions: [
						{ status: 'active', stripe_schedule_id: 'sub_sched_1', stripe_subscription_id: 'sub_1' },
					],
				},
				'2026-10-30',
			),
		).toBe('active');
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: null,
					stripeScheduleId: 'sub_sched_1',
					subscriptions: [
						{ status: 'scheduled', stripe_schedule_id: 'sub_sched_1', stripe_subscription_id: null },
					],
				},
				'2026-10-30',
			),
		).toBe('active');
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: null,
					stripeScheduleId: 'sub_sched_1',
					subscriptions: [],
				},
				'2026-10-30',
			),
		).toBe('active');
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: null,
					stripeScheduleId: null,
					subscriptions: [
						{ status: 'canceled', stripe_schedule_id: 'sub_sched_1', stripe_subscription_id: 'sub_1' },
					],
				},
				'2026-10-30',
			),
		).toBe('canceled');
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: false,
					endDate: null,
					stripeScheduleId: 'sub_sched_1',
					subscriptions: [
						{ status: 'canceled', stripe_schedule_id: 'sub_sched_1', stripe_subscription_id: 'sub_1' },
					],
				},
				'2026-10-30',
			),
		).toBeNull();
		expect(
			resolveMandateLifecycleStatus(
				{
					isActive: true,
					endDate: '2026-09-01',
					stripeScheduleId: null,
					subscriptions: [
						{ status: 'canceled', stripe_schedule_id: 'sub_sched_1', stripe_subscription_id: 'sub_1' },
					],
				},
				'2026-10-30',
			),
		).toBeNull();
	});

	it('prefers invite email and formats payment-invite sent status', () => {
		expect(resolvePaymentInviteSentStatus(null)).toEqual({
			tone: 'warning',
			label: 'Nog niet verstuurd',
		});
		expect(resolvePaymentInviteSentStatus('2026-10-20T10:00:00Z')).toEqual({
			tone: 'success',
			label: 'Verstuurd op 20-10-2026',
		});
	});

	it('resolves invite seed email invite > parent > student', () => {
		expect(
			resolveMandateInviteSeedEmail({
				inviteEmail: 'invite@ex.com',
				parentEmail: 'ouder@ex.com',
				studentEmail: 'kind@ex.com',
			}),
		).toBe('invite@ex.com');
		expect(
			resolveMandateInviteSeedEmail({
				inviteEmail: null,
				parentEmail: 'ouder@ex.com',
				studentEmail: 'kind@ex.com',
			}),
		).toBe('ouder@ex.com');
		expect(
			resolveMandateInviteSeedEmail({
				inviteEmail: null,
				parentEmail: null,
				studentEmail: 'kind@ex.com',
			}),
		).toBe('kind@ex.com');
	});

	it('builds ouder and leerling autocomplete suggestions without duplicates', () => {
		expect(
			buildMandateRecipientSuggestions({
				parentEmail: 'ouder@ex.com',
				studentEmail: 'kind@ex.com',
			}),
		).toEqual([
			{ value: 'ouder@ex.com', label: 'Ouder', description: 'ouder@ex.com' },
			{ value: 'kind@ex.com', label: 'Leerling', description: 'kind@ex.com' },
		]);
		expect(
			buildMandateRecipientSuggestions({
				parentEmail: 'zelfde@ex.com',
				studentEmail: 'Zelfde@ex.com',
			}),
		).toEqual([{ value: 'zelfde@ex.com', label: 'Ouder', description: 'zelfde@ex.com' }]);
		expect(buildMandateRecipientSuggestions({ parentEmail: null, studentEmail: 'kind@ex.com' })).toEqual([
			{ value: 'kind@ex.com', label: 'Leerling', description: 'kind@ex.com' },
		]);
	});

	it('maps a canceled status row into the payment-invite dialog target', () => {
		const statusRow: MandateStatusRow = {
			lesson_agreement_id: 'agr-9',
			student_user_id: 'stu-9',
			student: {
				user_id: 'stu-9',
				first_name: 'Tess',
				last_name: 'Zee',
				email: 'tess@ex.com',
				avatar_url: null,
			},
			parent_email: 'ouder@ex.com',
			lesson_type_name: 'Piano',
			start_date: '2026-01-01',
			agreement_active: true,
			subscription_status: 'canceled',
			lifecycle_status: 'canceled',
		};
		expect(mandateStatusRowToInviteTarget(statusRow)).toEqual({
			lesson_agreement_id: 'agr-9',
			student_user_id: 'stu-9',
			student: {
				user_id: 'stu-9',
				first_name: 'Tess',
				last_name: 'Zee',
				email: 'tess@ex.com',
				avatar_url: null,
			},
			parent_email: 'ouder@ex.com',
			recipient_email: 'ouder@ex.com',
			lesson_type_name: 'Piano',
			start_date: '2026-01-01',
			end_date: null,
			created_at: '2026-01-01',
			last_sent_at: null,
			days_waiting: 0,
		});
	});
});
