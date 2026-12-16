import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { jsonResponse, missingSiteBaseUrlResponse, resolveAllowedSiteUrl, resolveSiteBaseUrl } from '../http/http.ts';
import { fetchUserRole, requireAuthenticatedUser } from '../supabase.ts';
import { isAdminRole } from '../supabaseHelpers.ts';
import { getEmailEvent } from './emailEvents.ts';
import {
	appendFooter,
	buildPendingFooter,
	buildPortalFooter,
	resolveResendApiErrorMessage,
	type SendTemplateEmailBody,
	validateSendTemplateEmailBodyInput,
} from './sendTemplateEmailBodyHelpers.ts';

export type { SendTemplateEmailBody } from './sendTemplateEmailBodyHelpers.ts';

export function validateSendTemplateEmailBody(body: SendTemplateEmailBody): Response | null {
	const error = validateSendTemplateEmailBodyInput(body);
	if (error) return jsonResponse(400, { error });
	return null;
}

export function validateMailConfig(resendKey: string, fromEmail: string): Response | null {
	if (!resendKey || !fromEmail) {
		console.error('Missing RESEND_API_KEY or RESEND_FROM_EMAIL');
		return jsonResponse(500, { error: 'Mail-configuratie ontbreekt' });
	}
	return null;
}

export async function authenticateSendTemplateEmailRequest(
	authHeader: string,
	supabaseUrl: string,
	anonKey: string,
	serviceKey: string,
): Promise<Response | null> {
	const token = authHeader.replace(/^Bearer\s+/i, '');
	if (token === serviceKey) return null;

	const userClient = createClient(supabaseUrl, anonKey, {
		global: { headers: { Authorization: authHeader } },
		auth: { autoRefreshToken: false, persistSession: false },
	});
	const authn = await requireAuthenticatedUser(userClient);
	if (!authn.ok) return authn.response;
	const role = await fetchUserRole(userClient, authn.user.id);
	if (!isAdminRole(role)) {
		return jsonResponse(403, { error: 'Geen rechten' });
	}
	return null;
}

export function resolveEmailEvent(
	eventKey: string,
): Response | { eventDef: NonNullable<ReturnType<typeof getEmailEvent>> } {
	const eventDef = getEmailEvent(eventKey);
	if (!eventDef) return jsonResponse(404, { error: `Onbekend event: ${eventKey}` });
	return { eventDef };
}

export async function loadEmailTemplate(
	admin: ReturnType<typeof createClient>,
	eventKey: string,
): Promise<Response | { template: { subject: string; body_markdown: string } }> {
	const { data: template, error: tErr } = await admin
		.from('email_templates')
		.select('subject, body_markdown')
		.eq('event_key', eventKey)
		.maybeSingle();

	if (tErr) {
		console.error('template fetch error', tErr);
		return jsonResponse(500, { error: 'Kon template niet ophalen' });
	}
	if (!template) return jsonResponse(404, { error: 'Template bestaat niet' });
	return { template };
}

export async function buildRenderedEmailHtml(
	admin: ReturnType<typeof createClient>,
	req: Request,
	body: SendTemplateEmailBody,
	templateHtml: string,
): Promise<string | Response> {
	const { data: profile } = await admin.from('profiles').select('user_id').eq('email', body.to).maybeSingle();
	if (!profile) return appendFooter(templateHtml, buildPendingFooter());
	const baseUrl = resolveAllowedSiteUrl(body.site_url) ?? resolveSiteBaseUrl(req);
	if (!baseUrl) return missingSiteBaseUrlResponse();
	return appendFooter(templateHtml, buildPortalFooter(baseUrl, body.to));
}

export async function sendEmailViaResend(input: {
	resendKey: string;
	fromEmail: string;
	to: string;
	subject: string;
	html: string;
}): Promise<Response | { messageId: string | null }> {
	const resendResp = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${input.resendKey}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			from: input.fromEmail,
			to: [input.to],
			subject: input.subject,
			html: input.html,
		}),
	});

	if (!resendResp.ok) {
		const errText = await resendResp.text();
		console.error('Resend error', resendResp.status, errText);
		return jsonResponse(502, { error: resolveResendApiErrorMessage(errText), detail: errText });
	}

	const result = await resendResp.json().catch(() => ({}));
	return { messageId: (result as { id?: string }).id ?? null };
}

export {
	normalizeTemplateVars as normalizeVars,
	renderEmailTemplateBody,
	renderTemplate,
} from './sendTemplateEmailBodyHelpers.ts';
