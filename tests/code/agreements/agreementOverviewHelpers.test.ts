import { describe, expect, it } from 'bun:test';
import {
	CANCEL_AGREEMENT_FALLBACK,
	formatAgreementLessonTypeLabel,
	formatAgreementPeriodLabel,
	resolveCancelAgreementInvokeResult,
} from '../../../src/lib/agreements/agreementOverviewHelpers';

describe('agreementOverviewHelpers', () => {
	it('formats period and lesson type label with missing-field fallbacks', () => {
		expect(formatAgreementPeriodLabel('2026-12-11', '2027-06-08')).toBe('11-12-2026 t/m 08-06-2027');
		expect(formatAgreementPeriodLabel('2026-12-11', null)).toBe('Doorlopend vanaf 11-12-2026');
		expect(
			formatAgreementLessonTypeLabel({
				name: 'Bandcoaching',
				durationMinutes: 60,
				frequency: 'biweekly',
			}),
		).toBe('Bandcoaching · 60 min · Tweewekelijks');
		expect(
			formatAgreementLessonTypeLabel({
				name: 'Piano',
				durationMinutes: null,
				frequency: 'weekly',
			}),
		).toBe('-');
	});

	it('prefers the cancel invoke transport error over a payload body', () => {
		expect(
			resolveCancelAgreementInvokeResult(
				{ ok: true, cancellation_effective_date: '2027-02-28' },
				'transport failed',
			),
		).toEqual({
			ok: false,
			message: 'transport failed',
		});
	});

	it('uses the cancel payload error when the edge function reports failure', () => {
		expect(resolveCancelAgreementInvokeResult({ error: 'commitment_end too soon' }, null)).toEqual({
			ok: false,
			message: 'commitment_end too soon',
		});
	});

	it('falls back when cancel ok is missing or the effective date is not a string', () => {
		expect(resolveCancelAgreementInvokeResult(null, null)).toEqual({
			ok: false,
			message: CANCEL_AGREEMENT_FALLBACK,
		});
		expect(resolveCancelAgreementInvokeResult({ ok: true }, null)).toEqual({
			ok: false,
			message: CANCEL_AGREEMENT_FALLBACK,
		});
	});

	it('returns cancel effective date and stripeUpdated flag on success', () => {
		expect(
			resolveCancelAgreementInvokeResult(
				{ ok: true, cancellation_effective_date: '2027-02-28', stripeUpdated: true },
				null,
			),
		).toEqual({
			ok: true,
			cancellation_effective_date: '2027-02-28',
			stripeUpdated: true,
		});
		expect(
			resolveCancelAgreementInvokeResult({ ok: true, cancellation_effective_date: '2027-02-28' }, null),
		).toEqual({
			ok: true,
			cancellation_effective_date: '2027-02-28',
			stripeUpdated: false,
		});
	});
});
