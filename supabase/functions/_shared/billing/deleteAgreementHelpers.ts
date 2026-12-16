/** Pure helpers for privileged agreement delete (Stripe unlink then DB delete). */

const TERMINAL_STRIPE_SUBSCRIPTION_STATUSES = new Set(['canceled', 'incomplete_expired']);

/** Unique Stripe schedule ids from the agreement row and any subscription rows. */
export function collectAgreementDeleteScheduleIds(
	agreementScheduleId: string | null | undefined,
	subscriptionScheduleIds: ReadonlyArray<string | null | undefined>,
): string[] {
	const ids = new Set<string>();
	if (agreementScheduleId) ids.add(agreementScheduleId);
	for (const scheduleId of subscriptionScheduleIds) {
		if (scheduleId) ids.add(scheduleId);
	}
	return [...ids];
}

/** True when delete must cancel Stripe before removing the agreement row. */
export function hasAgreementDeleteStripeTargets(
	scheduleIds: ReadonlyArray<string>,
	subscriptionIds: ReadonlyArray<string | null | undefined>,
): boolean {
	if (scheduleIds.length > 0) return true;
	return subscriptionIds.some((id) => Boolean(id));
}

export function shouldCancelStripeSubscription(status: string | null | undefined): boolean {
	if (!status) return false;
	return !TERMINAL_STRIPE_SUBSCRIPTION_STATUSES.has(status);
}
