import { describe, expect, it } from 'bun:test';
import {
	buildArrangedPaymentLinkInfo,
	buildBillingRecipientBundle,
	buildOpenPaymentLinkInfo,
	buildOpenPaymentLinkInfoFromComputed,
	buildPaymentLinkParties,
	buildPaymentLinkPreview,
	resolveLessonTypeName,
} from '../../../supabase/functions/_shared/paymentLinkHelpers';
import {
	invalidPaymentLinkParamsResponse,
	parsePaymentLinkTokenBody,
} from '../../../supabase/functions/_shared/paymentLinkHttpHelpers';

const agreement = {
	id: 'a1',
	start_date: '2026-09-01',
	end_date: null,
	frequency: 'weekly',
	duration_minutes: 30,
	day_of_week: 1,
	minimum_term_end: '2027-02-28',
	student_user_id: 's1',
	teacher_user_id: 't1',
	lesson_type_id: 'lt1',
	is_active: true,
	stripe_schedule_id: null as string | null,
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
			minimum_term_end: '2027-02-28',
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
		};
		const preview = buildPaymentLinkPreview(
			{ monthlyCents: 5000, yearlyCents: 55000, lessonsCount: 40 },
			{
				amountCents: 15000,
				fromMonth: '2026-09',
				toMonth: '2026-11',
				lines: [{ month: '2026-09' }, { month: '2026-10' }, { month: '2026-11' }],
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
			minimum_term_end: '2027-02-28',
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
		});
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
