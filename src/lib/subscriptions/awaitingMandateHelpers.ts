import type { StatusTone } from '@/components/ui/status-indicator';
import { formatDbDateToUi } from '@/lib/date/date-format';
import type { UserOptional } from '@/types/users';

const OPEN_SUBSCRIPTION_STATUSES = new Set([
	'scheduled',
	'trialing',
	'active',
	'past_due',
	'unpaid',
	'incomplete',
	'paused',
]);

interface AwaitingMandateSubscriptionRef {
	status: string | null;
	stripe_schedule_id: string | null;
	stripe_subscription_id: string | null;
}

interface AwaitingMandateInput {
	isActive: boolean;
	endDate: string | null | undefined;
	stripeScheduleId: string | null | undefined;
	subscriptions: ReadonlyArray<AwaitingMandateSubscriptionRef>;
}

/** True when an open subscription already has a schedule or subscription in Stripe. */
function hasCollectableMandate(subscriptions: ReadonlyArray<AwaitingMandateSubscriptionRef>): boolean {
	return subscriptions.some(
		(s) =>
			OPEN_SUBSCRIPTION_STATUSES.has(s.status ?? '') && Boolean(s.stripe_schedule_id || s.stripe_subscription_id),
	);
}

/** True when Stripe already has a schedule or subscription id for this agreement. */
function hasMandateRecord(
	stripeScheduleId: string | null | undefined,
	subscriptions: ReadonlyArray<AwaitingMandateSubscriptionRef>,
): boolean {
	if (stripeScheduleId) return true;
	return subscriptions.some((s) => Boolean(s.stripe_schedule_id || s.stripe_subscription_id));
}

/**
 * Active agreement waiting on a Stripe mandate: no schedule on the agreement
 * and no prior mandate history (including canceled).
 */
function isAwaitingMandate(input: AwaitingMandateInput, today: string): boolean {
	if (!input.isActive) return false;
	if (input.endDate && input.endDate < today) return false;
	if (input.stripeScheduleId) return false;
	if (hasMandateRecord(null, input.subscriptions)) return false;
	return !hasCollectableMandate(input.subscriptions);
}

/**
 * Maps local agreement/subscription state onto Stripe Mandate lifecycle buckets.
 * pending = not yet usable; active = can collect;
 * canceled = revoked/unusable history while the agreement is still open (closed agreements are omitted).
 */
export function resolveMandateLifecycleStatus(
	input: AwaitingMandateInput,
	today: string,
): 'pending' | 'active' | 'canceled' | null {
	if (isAwaitingMandate(input, today)) return 'pending';
	if (!hasMandateRecord(input.stripeScheduleId, input.subscriptions)) return null;
	if (hasCollectableMandate(input.subscriptions)) return 'active';
	const agreementOpen = input.isActive && !(input.endDate && input.endDate < today);
	if (input.stripeScheduleId && agreementOpen) return 'active';
	if (!agreementOpen) return null;
	return 'canceled';
}

export interface MandateStatusRow {
	lesson_agreement_id: string;
	student_user_id: string;
	student: AwaitingMandateStudent;
	parent_email: string | null;
	lesson_type_name: string;
	start_date: string;
	agreement_active: boolean;
	subscription_status: string | null;
	lifecycle_status: 'active' | 'canceled';
}

interface AwaitingMandateStudent extends UserOptional {
	user_id: string;
}

export interface AwaitingMandateRow {
	lesson_agreement_id: string;
	student_user_id: string;
	student: AwaitingMandateStudent;
	parent_email: string | null;
	recipient_email: string | null;
	lesson_type_name: string;
	start_date: string;
	end_date: string | null;
	created_at: string;
	last_sent_at: string | null;
	days_waiting: number;
}

/** Shape a canceled mandate row for the shared payment-invite dialog. */
export function mandateStatusRowToInviteTarget(row: MandateStatusRow): AwaitingMandateRow {
	const recipientEmail = resolveMandateInviteSeedEmail({
		parentEmail: row.parent_email,
		studentEmail: row.student.email,
	});
	return {
		lesson_agreement_id: row.lesson_agreement_id,
		student_user_id: row.student_user_id,
		student: row.student,
		parent_email: row.parent_email,
		recipient_email: recipientEmail || null,
		lesson_type_name: row.lesson_type_name,
		start_date: row.start_date,
		end_date: null,
		created_at: row.start_date,
		last_sent_at: null,
		days_waiting: 0,
	};
}

/** Status chip for whether a payment invite was sent. */
export function resolvePaymentInviteSentStatus(lastSentAt: string | null | undefined): {
	tone: StatusTone;
	label: string;
} {
	if (!lastSentAt) {
		return { tone: 'warning', label: 'Nog niet verstuurd' };
	}
	return {
		tone: 'success',
		label: `Verstuurd op ${formatDbDateToUi(lastSentAt.slice(0, 10))}`,
	};
}

type MandateRecipientSuggestion = {
	value: string;
	label: string;
	description?: string;
};

/** Seed the invite field: last invite when known, else parent, else student account. */
export function resolveMandateInviteSeedEmail(input: {
	inviteEmail?: string | null;
	parentEmail?: string | null;
	studentEmail?: string | null;
}): string {
	return input.inviteEmail?.trim() || input.parentEmail?.trim() || input.studentEmail?.trim() || '';
}

/** Suggestion rows for the mandate invite autocomplete (ouder before leerling). */
export function buildMandateRecipientSuggestions(input: {
	parentEmail?: string | null;
	studentEmail?: string | null;
}): MandateRecipientSuggestion[] {
	const parent = input.parentEmail?.trim() || '';
	const student = input.studentEmail?.trim() || '';
	const items: MandateRecipientSuggestion[] = [];
	if (parent) {
		items.push({ value: parent, label: 'Ouder', description: parent });
	}
	if (student && student.toLowerCase() !== parent.toLowerCase()) {
		items.push({ value: student, label: 'Leerling', description: student });
	}
	return items;
}
