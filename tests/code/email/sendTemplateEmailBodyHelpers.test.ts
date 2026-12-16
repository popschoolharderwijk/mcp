import { describe, expect, it } from 'bun:test';
import {
	formatMailDate,
	isDefinedTemplateVar,
	isValidTemplateRecipient,
	normalizeTemplateVars,
	renderEmailTemplateBody,
	renderTemplate,
	resolveResendApiErrorMessage,
	resolveSendTemplateEmailEventKeyError,
	resolveSendTemplateEmailRecipientError,
	validateSendTemplateEmailBodyInput,
} from '../../../supabase/functions/_shared/email/sendTemplateEmailBodyHelpers';

describe('resolveResendApiErrorMessage', () => {
	it('maps an unverified domain to a Dutch config hint', () => {
		expect(
			resolveResendApiErrorMessage(
				'{"message":"The mplifi.nl domain is not verified. Please, add and verify your domain on https://resend.com/domains"}',
			),
		).toBe('Afzenderdomein is niet geverifieerd in Resend (controleer RESEND_FROM_EMAIL)');
	});

	it('falls back for unknown Resend bodies', () => {
		expect(resolveResendApiErrorMessage('gateway boom')).toBe('Mail-verzending mislukt');
	});
});

describe('isDefinedTemplateVar', () => {
	it('returns true for string and number values', () => {
		expect(isDefinedTemplateVar('Jan')).toBe(true);
		expect(isDefinedTemplateVar(42)).toBe(true);
	});

	it('returns false for null and undefined values', () => {
		expect(isDefinedTemplateVar(null)).toBe(false);
		expect(isDefinedTemplateVar(undefined)).toBe(false);
	});
});

describe('normalizeTemplateVars', () => {
	it('returns empty object for undefined input', () => {
		expect(normalizeTemplateVars(undefined)).toEqual({});
	});

	it('skips null and undefined values', () => {
		expect(normalizeTemplateVars({ name: 'Jan', age: null, city: undefined })).toEqual({ name: 'Jan' });
	});

	it('stringifies numeric values', () => {
		expect(normalizeTemplateVars({ count: 3 })).toEqual({ count: '3' });
	});
});

describe('isValidTemplateRecipient', () => {
	it('accepts valid email addresses', () => {
		expect(isValidTemplateRecipient('jan@test.nl')).toBe(true);
	});

	it('rejects invalid email addresses', () => {
		expect(isValidTemplateRecipient('not-an-email')).toBe(false);
	});
});

describe('resolveSendTemplateEmailEventKeyError', () => {
	it('returns error when event key is missing', () => {
		expect(resolveSendTemplateEmailEventKeyError(undefined)).toBe('event_key vereist');
	});

	it('returns null when event key is present', () => {
		expect(resolveSendTemplateEmailEventKeyError('welcome')).toBeNull();
	});
});

describe('resolveSendTemplateEmailRecipientError', () => {
	it('returns error when recipient is invalid', () => {
		expect(resolveSendTemplateEmailRecipientError('invalid')).toBe('Ongeldig e-mailadres');
	});

	it('returns null when recipient is valid', () => {
		expect(resolveSendTemplateEmailRecipientError('jan@test.nl')).toBeNull();
	});
});

describe('validateSendTemplateEmailBodyInput', () => {
	it('returns event key error first', () => {
		expect(validateSendTemplateEmailBodyInput({ event_key: '', to: 'jan@test.nl' })).toBe('event_key vereist');
	});

	it('returns recipient error when event key is valid', () => {
		expect(validateSendTemplateEmailBodyInput({ event_key: 'welcome', to: 'invalid' })).toBe(
			'Ongeldig e-mailadres',
		);
	});

	it('returns null for valid body input', () => {
		expect(validateSendTemplateEmailBodyInput({ event_key: 'welcome', to: 'jan@test.nl' })).toBeNull();
	});
});

describe('formatMailDate', () => {
	it('formats YYYY-MM-dd as a Dutch long date', () => {
		expect(formatMailDate('2026-12-03')).toBe('donderdag 3 december 2026');
	});

	it('leaves non-ISO values unchanged', () => {
		expect(formatMailDate('al geformatteerd')).toBe('al geformatteerd');
	});
});

describe('renderTemplate', () => {
	it('replaces known placeholders', () => {
		expect(renderTemplate('Hallo {{ name }}', { name: 'Jan' })).toBe('Hallo Jan');
	});

	it('keeps unknown placeholders unchanged', () => {
		expect(renderTemplate('Hallo {{ name }}', {})).toBe('Hallo {{ name }}');
	});

	it('formats {{datum}} and {{startdatum}} as Dutch long dates', () => {
		expect(renderTemplate('Op {{datum}}', { datum: '2026-06-03' })).toBe('Op woensdag 3 juni 2026');
		expect(renderTemplate('Vanaf {{startdatum}}', { startdatum: '2026-11-10' })).toBe(
			'Vanaf dinsdag 10 november 2026',
		);
	});
});

describe('renderEmailTemplateBody', () => {
	it('does not turn Markdown links in plain vars into HTML anchors', () => {
		const html = renderEmailTemplateBody('Hoi {{leerling_naam}},', {
			leerling_naam: 'Jan [klik hier](https://evil.example)',
		});
		expect(html).toBe('<p>Hoi Jan [klik hier](https://evil.example),</p>');
		expect(html.includes('<a ')).toBe(false);
	});

	it('HTML-escapes angle brackets in plain vars', () => {
		expect(
			renderEmailTemplateBody('Hoi {{leerling_naam}},', {
				leerling_naam: '<script>alert(1)</script>',
			}),
		).toBe('<p>Hoi &lt;script&gt;alert(1)&lt;/script&gt;,</p>');
	});

	it('still renders trusted betaalblok Markdown as links', () => {
		const html = renderEmailTemplateBody('Details:\n\n{{betaalblok}}', {
			betaalblok: '[Betaalmethode koppelen](https://mcp.example/pay?t=abc)',
		});
		expect(html).toBe('<p>Details:</p>\n<p><a href="https://mcp.example/pay?t=abc">Betaalmethode koppelen</a></p>');
	});

	it('keeps template Markdown links whose href is a placeholder', () => {
		const html = renderEmailTemplateBody('[Aanmelding bevestigen]({{bevestigingslink}})', {
			bevestigingslink: 'https://mcp.example/confirm?t=xyz',
		});
		expect(html).toBe('<p><a href="https://mcp.example/confirm?t=xyz">Aanmelding bevestigen</a></p>');
	});

	it('preserves regex replacement tokens like $& in bevestigingslink', () => {
		const html = renderEmailTemplateBody('[Aanmelding bevestigen]({{bevestigingslink}})', {
			bevestigingslink: 'https://mcp.example/confirm?t=a$&b',
		});
		expect(html).toBe('<p><a href="https://mcp.example/confirm?t=a$&amp;b">Aanmelding bevestigen</a></p>');
	});

	it('does not treat a non-http bevestigingslink as a safe href', () => {
		const html = renderEmailTemplateBody('[Aanmelding bevestigen]({{bevestigingslink}})', {
			bevestigingslink: 'javascript:alert(1)',
		});
		expect(html).toBe('<p>Aanmelding bevestigen</p>');
		expect(html.includes('<a ')).toBe(false);
	});

	it('formats date placeholders in the body', () => {
		expect(renderEmailTemplateBody('Op {{datum}}', { datum: '2026-06-03' })).toBe('<p>Op woensdag 3 juni 2026</p>');
	});
});
