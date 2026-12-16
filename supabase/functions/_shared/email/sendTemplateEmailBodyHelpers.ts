import { escapeHtml, markdownToHtml } from '../markdown/markdownToHtmlHelpers.ts';

export function buildPortalFooter(baseUrl: string, recipient: string): string {
	const loginUrl = `${baseUrl}/login?email=${encodeURIComponent(recipient)}`;
	return `
<div style="margin-top:32px;padding:16px 20px;border-top:1px solid #e5e5e5;font-family:Arial,sans-serif;font-size:13px;color:#555;text-align:center;">
  <p style="margin:0 0 8px;">Log in op het portaal voor meer informatie:</p>
  <p style="margin:0;"><a href="${loginUrl}" style="color:#ea580c;text-decoration:none;font-weight:600;">Open het portaal</a></p>
  <p style="margin:8px 0 0;font-size:11px;color:#999;">Je ontvangt direct een inloglink op ${recipient}.</p>
</div>`;
}

export function buildPendingFooter(): string {
	return `
<div style="margin-top:32px;padding:16px 20px;border-top:1px solid #e5e5e5;font-family:Arial,sans-serif;font-size:13px;color:#555;text-align:center;">
  <p style="margin:0;">Je kunt inloggen op het portaal zodra je aanmelding is verwerkt. We nemen zo snel mogelijk contact met je op.</p>
</div>`;
}

export function appendFooter(html: string, footer: string): string {
	if (/<\/body>/i.test(html)) {
		return html.replace(/<\/body>/i, `${footer}</body>`);
	}
	return `${html}${footer}`;
}

/** YYYY-MM-dd → Dutch long date (e.g. "woensdag 3 december 2026"). */
export function formatMailDate(value: string): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
	const date = new Date(`${value}T12:00:00`);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleDateString('nl-NL', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric',
	});
}

const MAIL_DATE_VAR_KEYS = new Set(['datum', 'startdatum']);

/** Values that are trusted Markdown (server-built CTAs), not user/admin free text. */
const TRUSTED_MARKDOWN_VAR_KEYS = new Set(['betaalblok']);

/** Server-built https URLs used inside template Markdown link targets (e.g. bevestigingslink). */
const TRUSTED_URL_VAR_KEYS = new Set(['bevestigingslink']);

const TRUSTED_MARKDOWN_SENTINEL_PREFIX = 'EMAILTRUSTEDMD';
const TRUSTED_MARKDOWN_SENTINEL_SUFFIX = 'END';
const TRUSTED_HTTP_URL_PATTERN = /^https?:\/\/[^\s)]+$/i;

function resolveTemplateVarValue(key: string, value: string): string {
	if (MAIL_DATE_VAR_KEYS.has(key)) return formatMailDate(value);
	return value;
}

function trustedMarkdownSentinel(key: string): string {
	return `${TRUSTED_MARKDOWN_SENTINEL_PREFIX}${key}${TRUSTED_MARKDOWN_SENTINEL_SUFFIX}`;
}

function isTrustedHttpUrl(value: string): boolean {
	return TRUSTED_HTTP_URL_PATTERN.test(value);
}

function replaceTrustedUrlPlaceholders(templateMarkdown: string, vars: Record<string, string>): string {
	let markdown = templateMarkdown;
	for (const key of TRUSTED_URL_VAR_KEYS) {
		const value = vars[key];
		if (value === undefined || !isTrustedHttpUrl(value)) continue;
		markdown = markdown.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g'), () => value);
	}
	return markdown;
}

function replaceTrustedMarkdownPlaceholders(
	templateMarkdown: string,
	vars: Record<string, string>,
): { markdown: string; trustedHtmlBySentinel: Map<string, string> } {
	let markdown = templateMarkdown;
	const trustedHtmlBySentinel = new Map<string, string>();

	for (const key of TRUSTED_MARKDOWN_VAR_KEYS) {
		const value = vars[key];
		if (value === undefined) continue;
		const sentinel = trustedMarkdownSentinel(key);
		trustedHtmlBySentinel.set(sentinel, markdownToHtml(value));
		markdown = markdown.replace(new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g'), sentinel);
	}

	return { markdown, trustedHtmlBySentinel };
}

function restoreTrustedMarkdownFragments(html: string, trustedHtmlBySentinel: Map<string, string>): string {
	let restored = html;
	for (const [sentinel, fragmentHtml] of trustedHtmlBySentinel) {
		const wrapped = `<p>${sentinel}</p>`;
		if (restored.includes(wrapped)) {
			restored = restored.split(wrapped).join(fragmentHtml);
			continue;
		}
		restored = restored.split(sentinel).join(fragmentHtml);
	}
	return restored;
}

function substitutePlainVarsAsHtml(html: string, vars: Record<string, string>): string {
	return html.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => {
		const value = vars[key];
		if (value === undefined || value === null) return match;
		return escapeHtml(resolveTemplateVarValue(key, String(value)));
	});
}

export function renderTemplate(template: string, vars: Record<string, string>): string {
	return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
		const value = vars[key];
		if (value === undefined || value === null) return match;
		return resolveTemplateVarValue(key, String(value));
	});
}

/**
 * Renders an email body template safely: Markdown structure comes from the stored
 * template (and trusted CTA fragments such as betaalblok). All other placeholder
 * values are HTML-escaped after Markdown conversion so signup names cannot inject links.
 */
export function renderEmailTemplateBody(templateMarkdown: string, vars: Record<string, string>): string {
	const withTrustedUrls = replaceTrustedUrlPlaceholders(templateMarkdown, vars);
	const { markdown, trustedHtmlBySentinel } = replaceTrustedMarkdownPlaceholders(withTrustedUrls, vars);
	const html = restoreTrustedMarkdownFragments(markdownToHtml(markdown), trustedHtmlBySentinel);
	return substitutePlainVarsAsHtml(html, vars);
}

export function isDefinedTemplateVar(value: string | number | null | undefined): value is string | number {
	return value !== null && value !== undefined;
}

export function normalizeTemplateVars(
	input: Record<string, string | number | null | undefined> | undefined,
): Record<string, string> {
	const out: Record<string, string> = {};
	if (!input) return out;
	for (const [k, v] of Object.entries(input)) {
		if (!isDefinedTemplateVar(v)) continue;
		out[k] = String(v);
	}
	return out;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidTemplateRecipient(email: string): boolean {
	return EMAIL_RE.test(email);
}

export interface SendTemplateEmailBody {
	event_key: string;
	to: string;
	vars?: Record<string, string | number | null | undefined>;
	site_url?: string;
}

export function resolveSendTemplateEmailEventKeyError(eventKey: string | undefined): string | null {
	if (!eventKey || typeof eventKey !== 'string') return 'event_key vereist';
	return null;
}

export function resolveSendTemplateEmailRecipientError(to: string | undefined): string | null {
	if (!to || !isValidTemplateRecipient(to)) return 'Ongeldig e-mailadres';
	return null;
}

export function validateSendTemplateEmailBodyInput(body: SendTemplateEmailBody): string | null {
	return resolveSendTemplateEmailEventKeyError(body.event_key) ?? resolveSendTemplateEmailRecipientError(body.to);
}

/** Map Resend API error bodies to a stable Dutch UI message. */
export function resolveResendApiErrorMessage(errText: string): string {
	try {
		const parsed = JSON.parse(errText) as { message?: unknown };
		if (typeof parsed.message === 'string' && parsed.message.includes('domain is not verified')) {
			return 'Afzenderdomein is niet geverifieerd in Resend (controleer RESEND_FROM_EMAIL)';
		}
	} catch {
		/* not JSON */
	}
	return 'Mail-verzending mislukt';
}
