import { useEffect, useState } from 'react';
import { LuCreditCard } from 'react-icons/lu';
import { StripeButton } from '@/components/stripe/StripeButton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusIndicator, type StatusTone } from '@/components/ui/status-indicator';
import { useResendPaymentInvite } from '@/hooks/useResendPaymentInvite';
import { supabase } from '@/integrations/supabase/client';
import {
	mapStudentOutstandingPayments,
	type StudentOutstandingPaymentRow,
	type StudentOutstandingPaymentSource,
} from '@/lib/dashboard/studentOutstandingPaymentsHelpers';
import { formatDateToDb, now } from '@/lib/date/date-format';

function studentOutstandingPaymentStatusIndicator(status: StudentOutstandingPaymentRow['lifecycle_status']): {
	tone: StatusTone;
	label: string;
} {
	if (status === 'canceled') {
		return { tone: 'destructive', label: 'Geannuleerd' };
	}
	return { tone: 'warning', label: 'Nog niet geregeld' };
}

async function fetchStudentOutstandingPayments(studentUserId: string): Promise<StudentOutstandingPaymentRow[]> {
	const { data, error } = await supabase
		.from('lesson_agreements')
		.select(
			`
			id, is_active, start_date, end_date, stripe_schedule_id,
			lesson_types ( name ),
			scheduled_classes ( duration_minutes, frequency ),
			subscriptions ( status, stripe_schedule_id, stripe_subscription_id )
		`,
		)
		.eq('student_user_id', studentUserId);
	if (error) throw new Error(error.message);
	return mapStudentOutstandingPayments((data ?? []) as StudentOutstandingPaymentSource[], formatDateToDb(now()));
}

function OutstandingPaymentRow(props: {
	row: StudentOutstandingPaymentRow;
	busy: boolean;
	resolvePayHref: () => Promise<string | null>;
}) {
	const status = studentOutstandingPaymentStatusIndicator(props.row.lifecycle_status);
	return (
		<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg p-2">
			<div className="min-w-0 flex-1 space-y-1">
				<p className="truncate text-sm font-medium">{props.row.summary}</p>
				<StatusIndicator tone={status.tone} label={status.label} />
			</div>
			<StripeButton disabled={props.busy} resolveHref={props.resolvePayHref}>
				Open betaalscherm
			</StripeButton>
		</div>
	);
}

/** Student dashboard: agreements still needing mandate setup, with direct pay CTA. */
export function StudentOutstandingPayments({ studentUserId }: { studentUserId: string }) {
	const [rows, setRows] = useState<StudentOutstandingPaymentRow[] | null>(null);
	const { busyId, openPayPage } = useResendPaymentInvite();

	useEffect(() => {
		let cancelled = false;
		void fetchStudentOutstandingPayments(studentUserId)
			.then((next) => {
				if (!cancelled) setRows(next);
			})
			.catch(() => {
				if (!cancelled) setRows([]);
			});
		return () => {
			cancelled = true;
		};
	}, [studentUserId]);

	if (rows === null || rows.length === 0) return null;

	return (
		<Card>
			<CardHeader className="pb-2">
				<div className="flex items-center gap-2">
					<LuCreditCard className="h-5 w-5 text-primary" />
					<CardTitle className="text-base font-semibold">Openstaande betalingen</CardTitle>
				</div>
			</CardHeader>
			<CardContent className="space-y-1">
				{rows.map((row) => (
					<OutstandingPaymentRow
						key={row.lesson_agreement_id}
						row={row}
						busy={busyId === row.lesson_agreement_id}
						resolvePayHref={() => openPayPage(row.lesson_agreement_id)}
					/>
				))}
			</CardContent>
		</Card>
	);
}
