import { describe, expect, it } from 'bun:test';
import {
	collectAgreementDeleteScheduleIds,
	hasAgreementDeleteStripeTargets,
	shouldCancelStripeSubscription,
} from '../../../supabase/functions/_shared/billing/deleteAgreementHelpers';

describe('collectAgreementDeleteScheduleIds', () => {
	it('dedupes agreement and subscription schedule ids and drops nulls', () => {
		expect(collectAgreementDeleteScheduleIds('sched_a', ['sched_a', null, 'sched_b'])).toEqual([
			'sched_a',
			'sched_b',
		]);
		expect(collectAgreementDeleteScheduleIds(null, [null, undefined])).toEqual([]);
	});
});

describe('hasAgreementDeleteStripeTargets', () => {
	it('skips when no schedule or subscription ids remain', () => {
		expect(hasAgreementDeleteStripeTargets([], [null, undefined])).toBe(false);
	});

	it('unlinks when a schedule id or subscription id is present', () => {
		expect(hasAgreementDeleteStripeTargets(['sched_a'], [null])).toBe(true);
		expect(hasAgreementDeleteStripeTargets([], ['sub_1'])).toBe(true);
	});
});

describe('shouldCancelStripeSubscription', () => {
	it('cancels non-terminal Stripe statuses and skips terminal ones', () => {
		expect(shouldCancelStripeSubscription('active')).toBe(true);
		expect(shouldCancelStripeSubscription('past_due')).toBe(true);
		expect(shouldCancelStripeSubscription('canceled')).toBe(false);
		expect(shouldCancelStripeSubscription('incomplete_expired')).toBe(false);
		expect(shouldCancelStripeSubscription(null)).toBe(false);
	});
});
