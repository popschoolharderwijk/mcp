import { describe, expect, it } from 'bun:test';
import {
	buildCatchUpRangeHint,
	buildPaymentLinkAgreementView,
	buildPaymentLinkCalculationRows,
	buildPaymentLinkOpeningCalculationRows,
	formatCentsNl,
	formatTermText,
	type PaymentLinkPreview,
	paymentLinkStudentProfile,
	resolveCheckoutStartError,
	resolveFirstMonthAmountRow,
	resolveMandateAwaitPollResult,
	resolveOpeningCalculationHeading,
	resolvePaymentLinkInfoFromInvoke,
	resolvePaymentLinkPriceCents,
	resolvePayPageView,
	runMandateAwaitPoll,
} from '../../../src/lib/stripe/paymentLinkPageHelpers';

function preview(
	partial: Partial<PaymentLinkPreview> & Pick<PaymentLinkPreview, 'monthlyCents' | 'yearlyCents' | 'catchUp'>,
): PaymentLinkPreview {
	return {
		catchUpCents: null,
		catchUpFromMonth: null,
		catchUpToMonth: null,
		proRata: false,
		proRataCents: null,
		missedLessons: null,
		firstMonth: false,
		...partial,
	};
}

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

	it('builds monthly calculation separate from catch-up / first-month opening rows', () => {
		expect(
			buildPaymentLinkCalculationRows(preview({ monthlyCents: 8880, yearlyCents: 97680, catchUp: false })),
		).toEqual([]);
		const catchUpFull = preview({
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
		});
		expect(buildPaymentLinkCalculationRows(catchUpFull)).toEqual([
			{ formula: 'Schooljaar (40 × € 24,42)', amountCents: 97680 },
			{ formula: 'Maandbedrag (÷ 11)', amountCents: 8880 },
		]);
		expect(buildPaymentLinkOpeningCalculationRows(catchUpFull)).toEqual([
			{ formula: '3 volledige maanden', amountCents: 26640 },
		]);
		expect(resolveOpeningCalculationHeading(catchUpFull)).toBe('Inhaalfactuur (3 maanden)');

		const catchUpProRata = preview({
			monthlyCents: 7338,
			yearlyCents: 80720,
			lessonsCount: 40,
			pricePerLessonCents: 2018,
			billingMonths: 11,
			catchUp: true,
			catchUpCents: 17978,
			catchUpFromMonth: '2026-10',
			catchUpToMonth: '2026-12',
			catchUpMonths: 3,
			proRata: true,
			proRataCents: 3302,
			missedLessons: 2,
		});
		expect(buildPaymentLinkCalculationRows(catchUpProRata)).toEqual([
			{ formula: 'Schooljaar (40 × € 20,18)', amountCents: 80720 },
			{ formula: 'Maandbedrag (÷ 11)', amountCents: 7338 },
		]);
		expect(buildPaymentLinkOpeningCalculationRows(catchUpProRata)).toEqual([
			{ formula: 'Startmaand na rato (2 lessen minder)', amountCents: 3302 },
			{ formula: '2 volledige maanden', amountCents: 14676 },
			{ formula: 'Totaal inhaalfactuur', amountCents: 17978, isSumTotal: true },
		]);
		expect(resolveOpeningCalculationHeading(catchUpProRata)).toBe('Inhaalfactuur (3 maanden)');

		const firstMonth = preview({
			monthlyCents: 8000,
			yearlyCents: 88000,
			lessonsCount: 40,
			pricePerLessonCents: 2000,
			billingMonths: 11,
			catchUp: false,
			proRata: true,
			proRataCents: 4000,
			missedLessons: 2,
			firstMonth: true,
		});
		expect(buildPaymentLinkCalculationRows(firstMonth)).toEqual([
			{ formula: 'Schooljaar (40 × € 20,00)', amountCents: 88000 },
			{ formula: 'Maandbedrag (÷ 11)', amountCents: 8000 },
		]);
		expect(buildPaymentLinkOpeningCalculationRows(firstMonth)).toEqual([
			{ formula: 'Startmaand na rato (2 lessen minder)', amountCents: 4000 },
		]);
		expect(resolveOpeningCalculationHeading(firstMonth)).toBe('Eerste maand');
	});

	it('shows first-month amounts row including explicit €0, not when catch-up', () => {
		expect(
			resolveFirstMonthAmountRow(
				preview({
					monthlyCents: 8000,
					yearlyCents: 88000,
					catchUp: false,
					firstMonth: true,
					proRata: true,
					proRataCents: 0,
				}),
			),
		).toEqual({ label: 'Eenmalige eerste maand', amountCents: 0 });
		expect(
			resolveFirstMonthAmountRow(
				preview({
					monthlyCents: 8000,
					yearlyCents: 88000,
					catchUp: true,
					catchUpCents: 20000,
					catchUpFromMonth: '2026-10',
					catchUpToMonth: '2026-12',
					proRata: true,
					proRataCents: 4000,
				}),
			),
		).toBeNull();
	});

	it('builds catch-up range hint without restating the amount', () => {
		expect(buildCatchUpRangeHint(preview({ monthlyCents: 7000, yearlyCents: 70000, catchUp: false }))).toBeNull();
		expect(
			buildCatchUpRangeHint(
				preview({
					monthlyCents: 7000,
					yearlyCents: 70000,
					catchUp: true,
					catchUpCents: 21000,
				}),
			),
		).toBeNull();
		expect(
			buildCatchUpRangeHint(
				preview({
					monthlyCents: 7000,
					yearlyCents: 70000,
					catchUp: true,
					catchUpCents: 21000,
					catchUpFromMonth: '2026-09',
					catchUpToMonth: '2026-11',
				}),
			),
		).toBe('09-2026 t/m 11-2026');
	});

	it('prefers snapshot lesson price over preview and defaults missing student fields', () => {
		expect(
			resolvePaymentLinkPriceCents({
				valid: true,
				price_per_lesson_cents: 2442,
				preview: preview({
					monthlyCents: 1,
					yearlyCents: 1,
					catchUp: false,
					pricePerLessonCents: 9999,
				}),
			}),
		).toBe(2442);
		expect(
			resolvePaymentLinkPriceCents({
				valid: true,
				preview: preview({
					monthlyCents: 1,
					yearlyCents: 1,
					catchUp: false,
					pricePerLessonCents: 1375,
				}),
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
				preview: preview({
					monthlyCents: 1,
					yearlyCents: 1,
					catchUp: false,
					pricePerLessonCents: 1375,
				}),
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
