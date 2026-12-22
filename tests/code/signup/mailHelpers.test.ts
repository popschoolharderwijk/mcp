import { describe, expect, it } from 'bun:test';
import {
	buildSignupConfirmationOptionDetails,
	buildSignupConfirmEmailVars,
	buildSignupConfirmUrl,
	buildSignupMailBaseVars,
	buildSignupMailFullName,
	formatSignupOptionPriceFromCents,
	pickSignupOptionPriceCents,
	resolveSignupMailRecipientEmail,
} from '../../../supabase/functions/_shared/signup/mailHelpers';

const body = {
	first_name: 'Anna',
	last_name: 'Jansen',
	email: 'Anna@Example.com',
	parent_email: 'Parent@Example.com',
};

describe('signup mail helpers', () => {
	it('builds full name and prefers parent recipient email', () => {
		expect(buildSignupMailFullName(body)).toBe('Anna Jansen');
		expect(resolveSignupMailRecipientEmail(body)).toBe('parent@example.com');
		expect(resolveSignupMailRecipientEmail({ ...body, parent_email: null })).toBe('anna@example.com');
	});

	it('formats option details and base vars from age tariffs', () => {
		expect(formatSignupOptionPriceFromCents(null)).toBe('');
		expect(formatSignupOptionPriceFromCents(2550)).toBe('€ 25,50');
		expect(buildSignupConfirmationOptionDetails(null)).toEqual({ frequentie: '', prijs: '' });
		expect(
			pickSignupOptionPriceCents(
				{ price_youth_cents: 2000, price_adult_cents: 2500 },
				'2010-01-01',
				'2026-09-01',
			),
		).toBe(2000);
		expect(
			pickSignupOptionPriceCents(
				{ price_youth_cents: 2000, price_adult_cents: 2500 },
				'2000-01-01',
				'2026-09-01',
			),
		).toBe(2500);
		expect(
			buildSignupConfirmationOptionDetails(
				{
					frequency: 'weekly',
					price_youth_cents: 2000,
					price_adult_cents: 2500,
				},
				'2010-01-01',
				'2026-09-01',
			),
		).toEqual({ frequentie: 'Wekelijks', prijs: '€ 20,00' });
		expect(
			buildSignupMailBaseVars({
				body,
				lessonTypeName: 'Piano',
				optionDetails: { frequentie: 'Wekelijks', prijs: '€ 20,00' },
			}),
		).toEqual({
			leerling_naam: 'Anna Jansen',
			les_type: 'Piano',
			frequentie: 'Wekelijks',
			prijs_per_les: '€ 20,00',
		});
	});

	it('adds a markdown-safe confirm URL variable', () => {
		expect(buildSignupConfirmUrl('https://example.com/', 'tok')).toBe(
			'https://example.com/signup/confirm?token=tok',
		);
		expect(
			buildSignupConfirmEmailVars({
				body,
				lessonTypeName: 'Piano',
				optionDetails: { frequentie: 'Wekelijks', prijs: '€ 20,00' },
				confirmUrl: 'https://example.com/signup/confirm?token=tok',
			}).bevestigingslink,
		).toBe('https://example.com/signup/confirm?token=tok');
	});
});
