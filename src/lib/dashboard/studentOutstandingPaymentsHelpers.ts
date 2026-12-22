import type { Tables } from '@/integrations/supabase/types';
import { formatAgreementLessonTypeLabel, formatAgreementPeriodLabel } from '@/lib/agreements/agreementOverviewHelpers';
import { resolveMandateLifecycleStatus } from '@/lib/subscriptions/awaitingMandateHelpers';

type StudentOutstandingPaymentStatus = 'pending' | 'canceled';

export interface StudentOutstandingPaymentRow {
	lesson_agreement_id: string;
	summary: string;
	lifecycle_status: StudentOutstandingPaymentStatus;
}

type SubscriptionRef = Pick<Tables<'subscriptions'>, 'status' | 'stripe_schedule_id' | 'stripe_subscription_id'>;

export type StudentOutstandingPaymentSource = Pick<
	Tables<'lesson_agreements'>,
	'id' | 'is_active' | 'start_date' | 'end_date' | 'stripe_schedule_id'
> & {
	lesson_types: Pick<Tables<'lesson_types'>, 'name'> | Pick<Tables<'lesson_types'>, 'name'>[] | null;
	scheduled_classes:
		| Pick<Tables<'scheduled_classes'>, 'duration_minutes' | 'frequency'>
		| Pick<Tables<'scheduled_classes'>, 'duration_minutes' | 'frequency'>[]
		| null;
	subscriptions: SubscriptionRef[] | null;
};

function unwrapLessonTypeName(
	value: Pick<Tables<'lesson_types'>, 'name'> | Pick<Tables<'lesson_types'>, 'name'>[] | null,
): string {
	if (!value) return 'Lestype';
	const row = Array.isArray(value) ? value[0] : value;
	return row?.name ?? 'Lestype';
}

function unwrapClassTimetable(
	value: StudentOutstandingPaymentSource['scheduled_classes'],
): Pick<Tables<'scheduled_classes'>, 'duration_minutes' | 'frequency'> | null {
	if (!value) return null;
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

function formatOutstandingPaymentSummary(row: StudentOutstandingPaymentSource): string {
	const cls = unwrapClassTimetable(row.scheduled_classes);
	const lessonTypeLabel = formatAgreementLessonTypeLabel({
		name: unwrapLessonTypeName(row.lesson_types),
		durationMinutes: cls?.duration_minutes ?? 0,
		frequency: cls?.frequency ?? 'weekly',
	});
	const periodLabel = formatAgreementPeriodLabel(row.start_date, row.end_date);
	if (lessonTypeLabel === '-') return periodLabel;
	return `${lessonTypeLabel} · ${periodLabel}`;
}

/** Keep only agreements that still need payment setup (pending or canceled mandate). */
export function mapStudentOutstandingPayments(
	rows: readonly StudentOutstandingPaymentSource[],
	today: string,
): StudentOutstandingPaymentRow[] {
	const out: StudentOutstandingPaymentRow[] = [];
	for (const row of rows) {
		const lifecycle = resolveMandateLifecycleStatus(
			{
				isActive: row.is_active,
				endDate: row.end_date,
				stripeScheduleId: row.stripe_schedule_id,
				subscriptions: row.subscriptions ?? [],
			},
			today,
		);
		if (lifecycle !== 'pending' && lifecycle !== 'canceled') continue;
		out.push({
			lesson_agreement_id: row.id,
			summary: formatOutstandingPaymentSummary(row),
			lifecycle_status: lifecycle,
		});
	}
	return out;
}
