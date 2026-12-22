/**
 * Shared signup confirmation / received mail vars + recipient. No Deno/DB IO for pure helpers.
 */

import { type FrequencyKey, getFrequencyLabel } from '../../../../src/lib/frequenciesHelpers.ts';
import { pickAgeTariffForBillingMonth } from '../billing/billingHelpers.ts';

export interface SignupMailPersonFields {
	first_name: string;
	last_name: string;
	email: string;
	parent_email?: string | null;
	date_of_birth?: string | null;
}

interface SignupConfirmationOptionDetails {
	frequentie: string;
	prijs: string;
}

export function buildSignupMailFullName(body: SignupMailPersonFields): string {
	return `${body.first_name.trim()} ${body.last_name.trim()}`.trim();
}

export function resolveSignupMailRecipientEmail(body: SignupMailPersonFields): string {
	const parentEmail = body.parent_email?.trim();
	const recipient = parentEmail && parentEmail.length > 0 ? parentEmail : body.email;
	return recipient.toLowerCase();
}

export function formatSignupOptionPriceFromCents(priceCents: number | null | undefined): string {
	if (priceCents == null) return '';
	return `€ ${(priceCents / 100).toFixed(2).replace('.', ',')}`;
}

export function pickSignupOptionPriceCents(
	option: { price_youth_cents: number; price_adult_cents: number },
	dateOfBirth: string | null | undefined,
	today: string,
): number {
	const tariff = pickAgeTariffForBillingMonth(dateOfBirth, `${today.slice(0, 7)}-01`);
	return tariff === 'youth' ? option.price_youth_cents : option.price_adult_cents;
}

export function buildSignupConfirmationOptionDetails(
	option: {
		frequency: FrequencyKey;
		price_youth_cents: number;
		price_adult_cents: number;
	} | null,
	dateOfBirth?: string | null,
	today = new Date().toISOString().slice(0, 10),
): SignupConfirmationOptionDetails {
	if (!option) {
		return { frequentie: '', prijs: '' };
	}
	return {
		frequentie: getFrequencyLabel(option.frequency),
		prijs: formatSignupOptionPriceFromCents(pickSignupOptionPriceCents(option, dateOfBirth, today)),
	};
}

export function buildSignupMailBaseVars(params: {
	body: SignupMailPersonFields;
	lessonTypeName: string | null | undefined;
	optionDetails: SignupConfirmationOptionDetails;
}) {
	return {
		leerling_naam: buildSignupMailFullName(params.body),
		les_type: params.lessonTypeName ?? '',
		frequentie: params.optionDetails.frequentie,
		prijs_per_les: params.optionDetails.prijs,
	};
}

export function buildSignupConfirmEmailVars(params: {
	body: SignupMailPersonFields;
	lessonTypeName: string | null | undefined;
	optionDetails: SignupConfirmationOptionDetails;
	confirmUrl: string;
}) {
	return {
		...buildSignupMailBaseVars(params),
		bevestigingslink: params.confirmUrl,
	};
}

export function buildSignupConfirmUrl(siteUrl: string, token: string): string {
	const base = siteUrl.replace(/\/+$/, '');
	return `${base}/signup/confirm?token=${encodeURIComponent(token)}`;
}
