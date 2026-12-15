import { describe, expect, it } from 'bun:test';
import {
	buildCatchUpRangeHint,
	buildPaymentLinkAgreementView,
	buildPaymentLinkCalculationRows,
	formatCentsNl,
	formatTermText,
	paymentLinkStudentProfile,
	resolveCheckoutStartError,
	resolveMandateAwaitPollResult,
	resolvePaymentLinkInfoFromInvoke,
	resolvePaymentLinkPriceCents,
	resolvePayPageView,
	runMandateAwaitPoll,
} from '../../../src/lib/stripe/paymentLinkPageHelpers';

describe('paymentLinkPageHelpers', () => {
	it('formats euro amounts with Dutch cents', () => {
		expect(formatCentsNl(1250)).toBe('€ 12,50');
	});

	it('omits term text without a commitment floor or when end equals that floor', () => {
		expect(formatTermText(null, null)).toBe('');
		expect(formatTermText('', '2027-06-30')).toBe('');
		expect(formatTermText('2027-04-30', '2027-04-30')).toBe('');
	});

	it('keeps only the commitment line for a later fixed end and appends renewal when open-ended', () => {
		const withLaterEnd = formatTermText('2027-02-28', '2027-06-30');
		const openEnded = formatTermText('2027-02-28', null);
		expect(withLaterEnd).not.toBe('');
		expect(openEnded.startsWith(withLaterEnd)).toBe(true);
		expect(openEnded === withLaterEnd).toBe(false);
	});

	it('builds aligned calculation rows from lesson price and billing months', () => {
		expect(
			buildPaymentLinkCalculationRows({
				monthlyCents: 8880,
				yearlyCents: 97680,
				catchUp: false,
				catchUpCents: null,
				catchUpFromMonth: null,
				catchUpToMonth: null,
			}),
		).toEqual([]);
		expect(
			buildPaymentLinkCalculationRows({
				monthlyCents: 8880,
				yearlyCents: 97680,
				lessonsCount: 40,
				pricePerLessonCents: 2442,
				billingMonths: 11,
				catchUp: true,
				catchUpCents: 26640,
				catchUpFromMonth: '2026-09',
				catchUpToMonth: '2026-11',
				catchUpMonths: 3,
			}),
		).toEqual([
			{ formula: 'Per schooljaar (40 × € 24,42)', amountCents: 97680 },
			{ formula: '÷ 11 factuurmaanden', amountCents: 8880 },
			{ formula: '3 gemiste maanden × maandtermijn', amountCents: 26640 },
		]);
	});

	it('builds catch-up range hint without restating the amount', () => {
		expect(
			buildCatchUpRangeHint({
				monthlyCents: 7000,
				yearlyCents: 70000,
				catchUp: false,
				catchUpCents: null,
				catchUpFromMonth: null,
				catchUpToMonth: null,
			}),
		).toBeNull();
		expect(
			buildCatchUpRangeHint({
				monthlyCents: 7000,
				yearlyCents: 70000,
				catchUp: true,
				catchUpCents: 21000,
				catchUpFromMonth: null,
				catchUpToMonth: null,
			}),
		).toBeNull();
		expect(
			buildCatchUpRangeHint({
				monthlyCents: 7000,
				yearlyCents: 70000,
				catchUp: true,
				catchUpCents: 21000,
				catchUpFromMonth: '2026-09',
				catchUpToMonth: '2026-11',
			}),
		).toBe('09-2026 t/m 11-2026');
	});

	it('prefers snapshot lesson price over preview and defaults missing student fields', () => {
		expect(
			resolvePaymentLinkPriceCents({
				valid: true,
				price_per_lesson_cents: 2442,
				preview: {
					monthlyCents: 1,
					yearlyCents: 1,
					catchUp: false,
					catchUpCents: null,
					catchUpFromMonth: null,
					catchUpToMonth: null,
					pricePerLessonCents: 9999,
				},
			}),
		).toBe(2442);
		expect(
			resolvePaymentLinkPriceCents({
				valid: true,
				preview: {
					monthlyCents: 1,
					yearlyCents: 1,
					catchUp: false,
					catchUpCents: null,
					catchUpFromMonth: null,
					catchUpToMonth: null,
					pricePerLessonCents: 1375,
				},
			}),
		).toBe(1375);
		expect(resolvePaymentLinkPriceCents({ valid: true })).toBeNull();
		expect(paymentLinkStudentProfile({ valid: true })).toEqual({
			first_name: null,
			last_name: null,
			avatar_url: null,
			email: null,
		});
		expect(
			paymentLinkStudentProfile({
				valid: true,
				student: {
					first_name: 'Roan',
					last_name: null,
					avatar_url: null,
					email: 'roan@ex.com',
				},
			}),
		).toEqual({
			first_name: 'Roan',
			last_name: null,
			avatar_url: null,
			email: 'roan@ex.com',
		});
	});

	it('builds pay-page agreement view with price euros and Dutch labels', () => {
		expect(
			buildPaymentLinkAgreementView({
				valid: true,
				lesson_type: 'Basles',
				duration_minutes: 30,
				frequency: 'weekly',
				price_per_lesson_cents: 2442,
				age_tariff: 'youth',
				start_date: '2026-12-11',
				end_date: '2027-06-08',
				commitment_end: '2027-04-30',
				student: {
					first_name: 'Teun',
					last_name: 'van der Heijden',
					avatar_url: null,
					email: null,
				},
			}),
		).toEqual({
			student: {
				first_name: 'Teun',
				last_name: 'van der Heijden',
				avatar_url: null,
				email: null,
			},
			lessonTypeLabel: 'Basles · 30 min · Wekelijks',
			pricePerLessonEuros: 24.42,
			ageTariffLabel: 'Jongerenprijs',
			periodLabel: '11-12-2026 t/m 08-06-2027',
			termText: formatTermText('2027-04-30', '2027-06-08'),
		});
		expect(
			buildPaymentLinkAgreementView({
				valid: true,
				start_date: '2026-10-29',
				end_date: '2027-04-30',
				commitment_end: '2027-04-30',
			}).termText,
		).toBe('');
		expect(
			buildPaymentLinkAgreementView({
				valid: true,
				lesson_type: 'Basles',
			}).ageTariffLabel,
		).toBe('');
		expect(
			buildPaymentLinkAgreementView({
				valid: true,
				preview: {
					monthlyCents: 1,
					yearlyCents: 1,
					catchUp: false,
					catchUpCents: null,
					catchUpFromMonth: null,
					catchUpToMonth: null,
					pricePerLessonCents: 1375,
				},
			}).pricePerLessonEuros,
		).toBe(13.75);
	});

	it('resolves pay page view branches', () => {
		expect(resolvePayPageView({ loadingInfo: true, completed: false, info: null })).toBe('loading');
		expect(resolvePayPageView({ loadingInfo: false, completed: true, info: null })).toBe('completed');
		expect(
			resolvePayPageView({
				loadingInfo: false,
				completed: true,
				info: { valid: true, arranged: true },
			}),
		).toBe('completed');
		expect(
			resolvePayPageView({ loadingInfo: false, completed: false, info: { valid: true, arranged: true } }),
		).toBe('arranged');
		expect(
			resolvePayPageView({
				loadingInfo: false,
				completed: false,
				info: { valid: true, arranged: true },
				hasCheckoutSession: true,
			}),
		).toBe('loading');
		expect(
			resolvePayPageView({
				loadingInfo: false,
				completed: false,
				info: { valid: true, arranged: true },
				error: 'Timeout',
			}),
		).toBe('details');
		expect(resolvePayPageView({ loadingInfo: false, completed: false, info: { valid: false } })).toBe('invalid');
		expect(resolvePayPageView({ loadingInfo: false, completed: false, info: { valid: true } })).toBe('details');
	});

	it('maps invoke and checkout start errors', async () => {
		expect(resolvePaymentLinkInfoFromInvoke(null, new Error('x'))).toEqual({ valid: false });
		expect(await resolveCheckoutStartError(new Error('boom'), undefined)).toBe('Kon Stripe Checkout niet starten');
		expect(await resolveCheckoutStartError(null, 'https://stripe.test')).toBe('');
		expect(resolveMandateAwaitPollResult({ arranged: false, attemptIndex: 2, maxAttempts: 3 })).toBe('timeout');
	});

	it('polls payment-link info until arranged or timeout', async () => {
		let calls = 0;
		const completed = await runMandateAwaitPoll({
			fetchInfo: async () => {
				calls += 1;
				return { valid: true, arranged: calls >= 2 };
			},
			maxAttempts: 3,
			intervalMs: 0,
			sleep: async () => undefined,
		});
		expect(completed).toEqual({ status: 'completed', info: { valid: true, arranged: true } });
		expect(calls).toBe(2);

		const timedOut = await runMandateAwaitPoll({
			fetchInfo: async () => ({ valid: true, arranged: false }),
			maxAttempts: 2,
			intervalMs: 0,
			sleep: async () => undefined,
		});
		expect(timedOut.status).toBe('timeout');
		expect(timedOut.info).toEqual({ valid: true, arranged: false });
	});
});
