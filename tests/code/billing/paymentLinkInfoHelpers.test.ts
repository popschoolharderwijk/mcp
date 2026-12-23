import { describe, expect, it } from 'bun:test';
import {
	buildArrangedPaymentLinkInfo,
	buildBillingRecipientBundle,
	buildOpenPaymentLinkInfo,
	buildOpenPaymentLinkInfoFromComputed,
	buildPaymentLinkComputationFromLoadedParts,
	buildPaymentLinkParties,
	buildPaymentLinkPreview,
	resolveLessonTypeName,
} from '../../../supabase/functions/_shared/payment-link/paymentLinkHelpers';
import {
	invalidPaymentLinkParamsResponse,
	parsePaymentLinkTokenBody,
} from '../../../supabase/functions/_shared/payment-link/paymentLinkHttpHelpers';

const agreement = {
	id: 'a1',
	start_date: '2026-09-01',
	end_date: null,
	frequency: 'weekly',
	duration_minutes: 30,
	day_of_week: 1,
	commitment_end: '2027-02-28',
	student_user_id: 's1',
	teacher_user_id: 't1',
	lesson_type_id: 'lt1',
	is_active: true,
	stripe_schedule_id: null as string | null,
	lesson_form_option_id: 'opt-1',
	price_youth_cents: 2000,
	price_adult_cents: 2500,
	payment_mode: 'subscription' as const,
	class_status: 'active',
	lesson_types: { name: 'Piano' },
};

const parties = {
	student: {
		first_name: 'Roan',
		last_name: 'van der Steen',
		avatar_url: 'https://example.com/roan.png',
		email: 'roan@ex.com',
	},
	teacher: {
		first_name: 'Sam',
		last_name: 'Docent',
		avatar_url: null,
		email: 'sam@ex.com',
	},
};

describe('paymentLinkInfoHelpers', () => {
	it('resolves lesson type name and arranged payload', () => {
		expect(resolveLessonTypeName(null)).toBe('Les');
		expect(resolveLessonTypeName({ name: 'Gitaar' })).toBe('Gitaar');
		expect(buildArrangedPaymentLinkInfo({ ...agreement, stripe_schedule_id: 'sch_1' }, parties)).toEqual({
			valid: true,
			arranged: true,
			lesson_type: 'Piano',
			duration_minutes: 30,
			frequency: 'weekly',
			student: parties.student,
			teacher: parties.teacher,
			start_date: '2026-09-01',
			end_date: null,
			commitment_end: '2027-02-28',
		});
	});

	it('builds open payload with catch-up preview and party profiles', () => {
		const catchUpPreview = {
			monthlyCents: 5000,
			yearlyCents: 55000,
			lessonsCount: 40,
			pricePerLessonCents: 1375,
			billingMonths: 11,
			catchUp: true,
			catchUpCents: 15000,
			catchUpFromMonth: '2026-09',
			catchUpToMonth: '2026-11',
			catchUpMonths: 3,
			proRata: false,
			proRataCents: null,
			missedLessons: null,
			firstMonth: false,
		};
		const preview = buildPaymentLinkPreview(
			{ monthlyCents: 5000, yearlyCents: 55000, lessonsCount: 40 },
			{
				kind: 'catch_up',
				amountCents: 15000,
				fromMonth: '2026-09',
				toMonth: '2026-11',
				lines: [{ month: '2026-09' }, { month: '2026-10' }, { month: '2026-11' }],
				proRata: false,
				proRataCents: null,
				missedLessons: null,
			},
			{ pricePerLessonCents: 1375, billingMonths: 11 },
		);
		expect(preview).toEqual(catchUpPreview);
		const overview = { pricePerLessonCents: 1375, ageTariff: 'youth' as const };
		expect(buildOpenPaymentLinkInfo(agreement, catchUpPreview, parties, overview)).toEqual({
			valid: true,
			arranged: false,
			lesson_type: 'Piano',
			duration_minutes: 30,
			frequency: 'weekly',
			student: parties.student,
			teacher: parties.teacher,
			start_date: '2026-09-01',
			end_date: null,
			commitment_end: '2027-02-28',
			price_per_lesson_cents: 1375,
			age_tariff: 'youth',
			preview: catchUpPreview,
		});
		expect(buildPaymentLinkPreview(null, null, null)).toBeNull();
		expect(buildOpenPaymentLinkInfoFromComputed(agreement, parties, null)).toEqual(
			buildOpenPaymentLinkInfo(agreement, null, parties, null),
		);
		expect(
			buildPaymentLinkPreview({ monthlyCents: 5000, yearlyCents: 55000, lessonsCount: 40 }, null, {
				pricePerLessonCents: 1375,
				billingMonths: 11,
			}),
		).toEqual({
			monthlyCents: 5000,
			yearlyCents: 55000,
			lessonsCount: 40,
			pricePerLessonCents: 1375,
			billingMonths: 11,
			catchUp: false,
			catchUpCents: null,
			catchUpFromMonth: null,
			catchUpToMonth: null,
			catchUpMonths: null,
			proRata: false,
			proRataCents: null,
			missedLessons: null,
			firstMonth: false,
		});
	});

	it('returns null when lesson option is missing', () => {
		expect(
			buildPaymentLinkComputationFromLoadedParts({
				agreement,
				today: '2026-09-15',
				dateOfBirth: '2010-01-01',
				option: null,
				settingsRows: [],
			}),
		).toBeNull();
	});

	it('builds a one-off preview from the youth tariff', () => {
		const computed = buildPaymentLinkComputationFromLoadedParts({
			agreement: { ...agreement, payment_mode: 'one_off' },
			today: '2026-09-15',
			dateOfBirth: '2010-01-01',
			option: {
				price_youth_cents: 4500,
				price_adult_cents: 5000,
			},
			settingsRows: [],
		});
		expect(computed?.overview).toEqual({ pricePerLessonCents: 4500, ageTariff: 'youth' });
		expect(computed?.preview.monthlyCents).toBe(4500);
		expect(computed?.preview.lessonsCount).toBe(1);
	});

	it('builds preview from youth tariff and includes catch-up when mandate is late', () => {
		const computed = buildPaymentLinkComputationFromLoadedParts({
			agreement,
			today: '2026-12-05',
			dateOfBirth: '2010-01-01',
			option: {
				price_youth_cents: 2000,
				price_adult_cents: 2500,
			},
			settingsRows: [
				{ key: 'school_year', value: { start_month: 9, end_month: 7, lesson_weeks: 40 } },
				{ key: 'vat', value: { age_threshold_years: 21, standard_rate_percent: 21 } },
			],
		});
		expect(computed?.overview).toEqual({ pricePerLessonCents: 2000, ageTariff: 'youth' });
		expect(computed).not.toBeNull();
		expect(computed?.preview.catchUp).toBe(true);
		expect(computed?.preview.catchUpMonths).toBe(4);
		expect(computed?.preview.catchUpCents).toBe((computed?.preview.monthlyCents ?? 0) * 4);
	});

	it('marks first_month pro-rata preview for mid-month start in the mandate month', () => {
		const computed = buildPaymentLinkComputationFromLoadedParts({
			agreement: { ...agreement, start_date: '2026-10-21', day_of_week: 3 },
			today: '2026-10-25',
			dateOfBirth: '2010-01-01',
			option: {
				price_youth_cents: 2000,
				price_adult_cents: 2500,
			},
			settingsRows: [
				{ key: 'school_year', value: { start_month: 9, end_month: 7, lesson_weeks: 40 } },
				{ key: 'vat', value: { age_threshold_years: 21, standard_rate_percent: 21 } },
			],
		});
		expect(computed?.preview.firstMonth).toBe(true);
		expect(computed?.preview.catchUp).toBe(false);
		expect(computed?.preview.proRata).toBe(true);
		expect(computed?.preview.missedLessons).toBe(2);
		expect(computed?.preview.proRataCents).toBe(
			(computed?.preview.monthlyCents ?? 0) - 2 * (computed?.preview.pricePerLessonCents ?? 0),
		);
	});

	it('marks catch_up pro-rata preview when mandate is after a mid-month start', () => {
		const computed = buildPaymentLinkComputationFromLoadedParts({
			agreement: { ...agreement, start_date: '2026-10-14', day_of_week: 3 },
			today: '2026-12-05',
			dateOfBirth: '2010-01-01',
			option: {
				price_youth_cents: 2000,
				price_adult_cents: 2500,
			},
			settingsRows: [
				{ key: 'school_year', value: { start_month: 9, end_month: 7, lesson_weeks: 40 } },
				{ key: 'vat', value: { age_threshold_years: 21, standard_rate_percent: 21 } },
			],
		});
		expect(computed?.preview.catchUp).toBe(true);
		expect(computed?.preview.firstMonth).toBe(false);
		expect(computed?.preview.proRata).toBe(true);
		expect(computed?.preview.missedLessons).toBe(1);
		expect(computed?.preview.catchUpMonths).toBe(3);
		expect(computed?.preview.catchUpCents).toBe(
			(computed?.preview.monthlyCents ?? 0) -
				(computed?.preview.pricePerLessonCents ?? 0) +
				2 * (computed?.preview.monthlyCents ?? 0),
		);
	});

	it('splits catch-up amounts across youth and adult months after birthday', () => {
		const computed = buildPaymentLinkComputationFromLoadedParts({
			agreement,
			today: '2026-12-05',
			dateOfBirth: '2005-10-15',
			option: {
				price_youth_cents: 2000,
				price_adult_cents: 2500,
			},
			settingsRows: [
				{ key: 'school_year', value: { start_month: 9, end_month: 7, lesson_weeks: 40 } },
				{ key: 'vat', value: { age_threshold_years: 21, standard_rate_percent: 21 } },
			],
		});
		expect(computed?.overview.ageTariff).toBe('youth');
		expect(computed?.preview.catchUpMonths).toBe(4);
		expect(computed?.preview.catchUpCents).toBe(7272 + 7272 + 9090 + 9090);
	});

	it('maps party profiles and nulls missing avatar fields', () => {
		expect(
			buildPaymentLinkParties(
				{
					first_name: 'Roan',
					last_name: 'van der Steen',
					avatar_url: 'https://example.com/roan.png',
					email: 'roan@ex.com',
				},
				null,
			),
		).toEqual({
			student: {
				first_name: 'Roan',
				last_name: 'van der Steen',
				avatar_url: 'https://example.com/roan.png',
				email: 'roan@ex.com',
			},
			teacher: {
				first_name: null,
				last_name: null,
				avatar_url: null,
				email: null,
			},
		});
	});
});

describe('paymentLinkHttpHelpers', () => {
	it('parses token body or rejects', () => {
		expect(
			parsePaymentLinkTokenBody({
				lesson_agreement_id: '11111111-1111-1111-1111-111111111111',
				token: 'tok',
			}),
		).toEqual({
			lesson_agreement_id: '11111111-1111-1111-1111-111111111111',
			token: 'tok',
		});
		expect(parsePaymentLinkTokenBody({ lesson_agreement_id: 'bad', token: 'tok' })).toBeNull();
		expect(invalidPaymentLinkParamsResponse().status).toBe(400);
	});
});

describe('buildBillingRecipientBundle', () => {
	it('prefers parent email', () => {
		expect(buildBillingRecipientBundle('ouder@ex.com', 'kind@ex.com')).toEqual({
			parentEmail: 'ouder@ex.com',
			accountEmail: 'kind@ex.com',
			recipient: 'ouder@ex.com',
		});
	});
});
