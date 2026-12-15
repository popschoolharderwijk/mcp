import { describe, expect, it } from 'bun:test';
import { resolveDeleteAgreementInvokeResult } from '@/lib/agreements/agreementDeleteInvokeHelpers';

describe('resolveDeleteAgreementInvokeResult', () => {
	it('prefers the invoke transport error over a payload body', () => {
		expect(resolveDeleteAgreementInvokeResult({ ok: true }, 'transport failed')).toEqual({
			ok: false,
			message: 'transport failed',
		});
	});

	it('uses the payload error when the edge function reports failure', () => {
		expect(resolveDeleteAgreementInvokeResult({ ok: false, error: 'Stripe unlink failed' }, null)).toEqual({
			ok: false,
			message: 'Stripe unlink failed',
		});
	});

	it('falls back when the payload is missing or not ok without an error string', () => {
		expect(resolveDeleteAgreementInvokeResult(null, null)).toEqual({
			ok: false,
			message: 'Kon overeenkomst niet verwijderen',
		});
		expect(resolveDeleteAgreementInvokeResult({ ok: false }, null)).toEqual({
			ok: false,
			message: 'Kon overeenkomst niet verwijderen',
		});
	});

	it('returns ok and whether Stripe was unlinked on success', () => {
		expect(resolveDeleteAgreementInvokeResult({ ok: true }, null)).toEqual({
			ok: true,
			stripeUnlinked: false,
		});
		expect(resolveDeleteAgreementInvokeResult({ ok: true, stripeUnlinked: true }, null)).toEqual({
			ok: true,
			stripeUnlinked: true,
		});
	});
});
