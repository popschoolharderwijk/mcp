interface StripeInvoiceLike {
	id: string;
	amount_due: number;
	amount_paid: number;
	currency: string;
	status?: string | null;
	hosted_invoice_url?: string | null;
	invoice_pdf?: string | null;
	period_start?: number | null;
	period_end?: number | null;
	status_transitions?: { paid_at?: number | null } | null;
}

export function extractStripeSubscriptionId(subscription: string | { id: string } | null | undefined): string | null {
	if (typeof subscription === 'string') return subscription;
	return subscription?.id ?? null;
}

/** Basil+: subscription id lives under `invoice.parent.subscription_details.subscription`. */
export function extractInvoiceSubscriptionId(invoice: {
	parent?: {
		type?: string | null;
		subscription_details?: {
			subscription?: string | { id: string } | null;
		} | null;
	} | null;
}): string | null {
	if (invoice.parent?.type != null && invoice.parent.type !== 'subscription_details') return null;
	return extractStripeSubscriptionId(invoice.parent?.subscription_details?.subscription);
}

export function stripeUnixTimestampToIso(timestamp: number | null | undefined): string | null {
	return timestamp ? new Date(timestamp * 1000).toISOString() : null;
}

export function buildSubscriptionInvoiceUpsertRow(subscriptionId: string, invoice: StripeInvoiceLike) {
	return {
		subscription_id: subscriptionId,
		stripe_invoice_id: invoice.id,
		amount_due: invoice.amount_due,
		amount_paid: invoice.amount_paid,
		currency: invoice.currency,
		status: invoice.status ?? 'open',
		hosted_invoice_url: invoice.hosted_invoice_url,
		invoice_pdf: invoice.invoice_pdf,
		period_start: stripeUnixTimestampToIso(invoice.period_start),
		period_end: stripeUnixTimestampToIso(invoice.period_end),
		paid_at: stripeUnixTimestampToIso(invoice.status_transitions?.paid_at),
	};
}

export function isScheduleSetupCheckoutSession(session: {
	mode: string;
	metadata?: { flow?: string } | null;
}): boolean {
	return session.mode === 'setup' && session.metadata?.flow === 'schedule_setup';
}

export function isOneOffPaymentCheckoutSession(session: {
	mode: string;
	metadata?: { flow?: string } | null;
}): boolean {
	return session.mode === 'payment' && session.metadata?.flow === 'one_off_payment';
}

export function isScheduleSetupIntent(setupIntent: { metadata?: { flow?: string } | null }): boolean {
	return setupIntent.metadata?.flow === 'schedule_setup';
}

export type ScheduleSetupIds = {
	lessonAgreementId: string;
	customerId: string;
	paymentMethodId: string;
	attemptId: string;
};

/** Requires agreement, customer, payment method, and SetupIntent/attempt id before schedule create. */
export function resolveScheduleSetupIds(input: {
	lessonAgreementId: string | null;
	customerId: string | null;
	paymentMethodId: string | null;
	attemptId: string | null;
}): ScheduleSetupIds | null {
	const { lessonAgreementId, customerId, paymentMethodId, attemptId } = input;
	if (!lessonAgreementId || !customerId || !paymentMethodId || !attemptId) return null;
	return { lessonAgreementId, customerId, paymentMethodId, attemptId };
}

type StripeWebhookAction =
	| 'upsert_subscription'
	| 'checkout_session_completed'
	| 'setup_intent_succeeded'
	| 'upsert_invoice'
	| 'cancel_schedule'
	| 'noop';

/** Event types the stripe-webhook edge function handles (Dashboard / Event Destination subscribe list). */
const STRIPE_WEBHOOK_EVENT_ACTIONS = {
	'customer.subscription.created': 'upsert_subscription',
	'customer.subscription.updated': 'upsert_subscription',
	'customer.subscription.deleted': 'upsert_subscription',
	'customer.subscription.paused': 'upsert_subscription',
	'customer.subscription.resumed': 'upsert_subscription',
	'checkout.session.completed': 'checkout_session_completed',
	'setup_intent.succeeded': 'setup_intent_succeeded',
	'invoice.paid': 'upsert_invoice',
	'invoice.finalized': 'upsert_invoice',
	'invoice.payment_failed': 'upsert_invoice',
	'invoice.payment_succeeded': 'upsert_invoice',
	'subscription_schedule.canceled': 'cancel_schedule',
} as const satisfies Record<string, Exclude<StripeWebhookAction, 'noop'>>;

export const STRIPE_WEBHOOK_ENABLED_EVENTS: readonly string[] = Object.keys(STRIPE_WEBHOOK_EVENT_ACTIONS);

export function resolveStripeWebhookAction(eventType: string): StripeWebhookAction {
	const action = STRIPE_WEBHOOK_EVENT_ACTIONS[eventType as keyof typeof STRIPE_WEBHOOK_EVENT_ACTIONS];
	return action ?? 'noop';
}

interface SubscriptionScheduleCancelTarget {
	scheduleId: string;
	lessonAgreementId: string | null;
	canceledAtIso: string | null;
}

export function resolveSubscriptionScheduleCancelTarget(schedule: {
	id: string;
	metadata?: { lesson_agreement_id?: string } | null;
	canceled_at?: number | null;
}): SubscriptionScheduleCancelTarget {
	return {
		scheduleId: schedule.id,
		lessonAgreementId: schedule.metadata?.lesson_agreement_id ?? null,
		canceledAtIso: stripeUnixTimestampToIso(schedule.canceled_at),
	};
}

export function buildCanceledSubscriptionUpdate(canceledAtIso: string): {
	status: 'canceled';
	canceled_at: string;
} {
	return {
		status: 'canceled',
		canceled_at: canceledAtIso,
	};
}

export function shouldClearAgreementScheduleForSubscriptionStatus(status: string): boolean {
	return status === 'canceled';
}

export function extractCheckoutSubscriptionId(subscription: string | { id: string } | null | undefined): string | null {
	if (typeof subscription === 'string') return subscription;
	return subscription?.id ?? null;
}

export function shouldHandleSubscriptionCheckout(session: {
	mode: string;
	subscription: string | { id: string } | null | undefined;
}): boolean {
	return session.mode === 'subscription' && Boolean(extractCheckoutSubscriptionId(session.subscription));
}

export function resolveSetupIntentId(setupIntent: string | { id: string } | null | undefined): string | null {
	if (typeof setupIntent === 'string') return setupIntent;
	return setupIntent?.id ?? null;
}

export function shouldProcessSetupCheckoutSession(session: {
	mode: string;
	metadata?: { flow?: string } | null;
}): boolean {
	return session.mode === 'setup' && isScheduleSetupCheckoutSession(session);
}

export function isStripeWebhookDataAction(
	action: StripeWebhookAction,
): action is 'upsert_subscription' | 'upsert_invoice' {
	return action === 'upsert_subscription' || action === 'upsert_invoice';
}

export function isStripeWebhookCheckoutAction(
	action: StripeWebhookAction,
): action is 'checkout_session_completed' | 'setup_intent_succeeded' {
	return action === 'checkout_session_completed' || action === 'setup_intent_succeeded';
}

export function isStripeWebhookScheduleCancelAction(action: StripeWebhookAction): action is 'cancel_schedule' {
	return action === 'cancel_schedule';
}
