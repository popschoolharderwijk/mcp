import { type StripeSubscriptionLike, stripeTimestampToIso } from '../_shared/stripe/stripeSubscriptionMapping.ts';

export function buildSubscriptionPayload(
	sub: StripeSubscriptionLike,
	lessonAgreementId: string,
	scheduleIdFromDb: string | null,
) {
	const firstItem = sub.items.data[0];

	return {
		lesson_agreement_id: lessonAgreementId,
		stripe_customer_id: stripeRefId(sub.customer),
		stripe_subscription_id: sub.id,
		stripe_price_id: firstItem?.price?.id ?? '',
		stripe_schedule_id: stripeRefId(sub.schedule) ?? scheduleIdFromDb ?? null,
		status: sub.status,
		current_period_start: stripeTimestampToIso(firstItem?.current_period_start),
		current_period_end: stripeTimestampToIso(firstItem?.current_period_end),
		cancel_at: stripeTimestampToIso(sub.cancel_at),
		canceled_at: stripeTimestampToIso(sub.canceled_at),
		default_payment_method_brand: paymentMethodBrand(sub.default_payment_method),
		latest_invoice_id: stripeRefId(sub.latest_invoice),
	};
}

function stripeRefId(value: string | { id?: string } | null | undefined): string | null {
	if (typeof value === 'string') return value;
	return value?.id ?? null;
}

function paymentMethodBrand(paymentMethod: StripeSubscriptionLike['default_payment_method']): string | null {
	if (typeof paymentMethod !== 'object' || !paymentMethod) return null;
	return paymentMethod.type ?? null;
}
