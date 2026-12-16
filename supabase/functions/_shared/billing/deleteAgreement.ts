import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import type Stripe from 'npm:stripe@23.3.0';
import { buildCanceledSubscriptionUpdate } from '../stripe/stripeWebhookHandlersHelpers.ts';
import { applyCanceledScheduleLocally, clearAgreementScheduleId } from '../stripe/subscriptionScheduleCancel.ts';
import { isTerminalScheduleStatus, resolveStripeSubscriptionId } from './billingHelpers.ts';
import { isStripeResourceMissingError } from './catchUpInvoiceHelpers.ts';
import {
	collectAgreementDeleteScheduleIds,
	hasAgreementDeleteStripeTargets,
	shouldCancelStripeSubscription,
} from './deleteAgreementHelpers.ts';
import { cancelScheduleIfActive } from './forceStartSubscriptionCore.ts';

type AgreementDeleteStripeRow = {
	id: string;
	stripe_schedule_id: string | null;
};

type SubscriptionDeleteRow = {
	id: string;
	stripe_subscription_id: string | null;
	stripe_schedule_id: string | null;
	status: string | null;
};

async function loadAgreementForDelete(
	admin: SupabaseClient,
	lessonAgreementId: string,
): Promise<AgreementDeleteStripeRow> {
	const { data, error } = await admin
		.from('lesson_agreements')
		.select('id, stripe_schedule_id')
		.eq('id', lessonAgreementId)
		.maybeSingle();
	if (error) throw new Error(error.message);
	if (!data) throw new Error('Overeenkomst niet gevonden');
	return data;
}

async function loadSubscriptionsForDelete(
	admin: SupabaseClient,
	lessonAgreementId: string,
): Promise<SubscriptionDeleteRow[]> {
	const { data, error } = await admin
		.from('subscriptions')
		.select('id, stripe_subscription_id, stripe_schedule_id, status')
		.eq('lesson_agreement_id', lessonAgreementId);
	if (error) throw new Error(error.message);
	return data ?? [];
}

function resolveLinkedScheduleSubscriptionId(schedule: Stripe.SubscriptionSchedule): string | null {
	return (
		resolveStripeSubscriptionId(schedule.subscription) ??
		resolveStripeSubscriptionId(schedule.released_subscription)
	);
}

async function cancelRetrievedScheduleAndLinkedSubscription(
	stripe: Stripe,
	schedule: Stripe.SubscriptionSchedule,
): Promise<void> {
	if (!isTerminalScheduleStatus(schedule.status)) {
		await cancelScheduleIfActive(stripe, schedule.id, schedule.status);
	}
	const linkedSubscriptionId = resolveLinkedScheduleSubscriptionId(schedule);
	if (!linkedSubscriptionId) return;
	await cancelRemoteSubscriptionIgnoringMissing(stripe, linkedSubscriptionId);
}

async function cancelStripeScheduleIfPresent(
	stripe: Stripe,
	admin: SupabaseClient,
	scheduleId: string,
	lessonAgreementId: string,
): Promise<void> {
	try {
		const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
		await cancelRetrievedScheduleAndLinkedSubscription(stripe, schedule);
		await applyCanceledScheduleLocally(admin, {
			id: scheduleId,
			metadata: { lesson_agreement_id: lessonAgreementId },
			canceled_at: Math.floor(Date.now() / 1000),
		});
	} catch (error) {
		if (isStripeResourceMissingError(error)) {
			await clearAgreementScheduleId(admin, lessonAgreementId);
			return;
		}
		throw error;
	}
}

async function cancelRemoteSubscriptionIgnoringMissing(stripe: Stripe, subscriptionId: string): Promise<void> {
	try {
		const remote = await stripe.subscriptions.retrieve(subscriptionId);
		if (!shouldCancelStripeSubscription(remote.status)) return;
		await stripe.subscriptions.cancel(subscriptionId);
	} catch (error) {
		if (!isStripeResourceMissingError(error)) throw error;
	}
}

async function markLocalSubscriptionCanceled(admin: SupabaseClient, subscriptionRowId: string): Promise<void> {
	const { error } = await admin
		.from('subscriptions')
		.update(buildCanceledSubscriptionUpdate(new Date().toISOString()))
		.eq('id', subscriptionRowId);
	if (error) throw new Error(error.message);
}

async function cancelStripeSubscriptionIfPresent(
	stripe: Stripe,
	admin: SupabaseClient,
	subscription: SubscriptionDeleteRow,
): Promise<void> {
	const subscriptionId = subscription.stripe_subscription_id;
	if (!subscriptionId || !shouldCancelStripeSubscription(subscription.status)) return;
	await cancelRemoteSubscriptionIgnoringMissing(stripe, subscriptionId);
	await markLocalSubscriptionCanceled(admin, subscription.id);
}

async function cancelResolvedStripeTargets(
	stripe: Stripe,
	admin: SupabaseClient,
	lessonAgreementId: string,
	scheduleIds: string[],
	subscriptions: SubscriptionDeleteRow[],
): Promise<void> {
	for (const scheduleId of scheduleIds) {
		await cancelStripeScheduleIfPresent(stripe, admin, scheduleId, lessonAgreementId);
	}
	for (const subscription of subscriptions) {
		await cancelStripeSubscriptionIfPresent(stripe, admin, subscription);
	}
}

/**
 * Cancel Stripe schedule/subscription for the agreement first. Throws when Stripe
 * unlink fails so the caller must not delete the agreement row.
 */
async function unlinkAgreementStripeBilling(
	admin: SupabaseClient,
	stripe: Stripe,
	lessonAgreementId: string,
): Promise<{ stripeUnlinked: boolean }> {
	const agreement = await loadAgreementForDelete(admin, lessonAgreementId);
	const subscriptions = await loadSubscriptionsForDelete(admin, lessonAgreementId);
	const scheduleIds = collectAgreementDeleteScheduleIds(
		agreement.stripe_schedule_id,
		subscriptions.map((row) => row.stripe_schedule_id),
	);
	if (
		!hasAgreementDeleteStripeTargets(
			scheduleIds,
			subscriptions.map((row) => row.stripe_subscription_id),
		)
	) {
		return { stripeUnlinked: false };
	}
	await cancelResolvedStripeTargets(stripe, admin, lessonAgreementId, scheduleIds, subscriptions);
	return { stripeUnlinked: true };
}

async function deleteAgreementRow(admin: SupabaseClient, lessonAgreementId: string): Promise<void> {
	const { error } = await admin.from('lesson_agreements').delete().eq('id', lessonAgreementId);
	if (error) throw new Error(error.message);
}

export async function deleteAgreementForAgreement(
	admin: SupabaseClient,
	stripe: Stripe,
	lessonAgreementId: string,
): Promise<{ stripeUnlinked: boolean }> {
	const unlink = await unlinkAgreementStripeBilling(admin, stripe, lessonAgreementId);
	await deleteAgreementRow(admin, lessonAgreementId);
	return unlink;
}
