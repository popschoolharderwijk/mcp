// Central registry of all event-driven email types.
// For each type we define the label, description, and available variables
// that can be used in subject and body via {{variable}} notation.
//
// Changes here must also be mirrored in `supabase/functions/_shared/email-events.ts`.

export interface EmailEventDefinition {
	key: string;
	label: string;
	description: string;
	variables: readonly string[];
	previewData: Record<string, string>;
}

const EMAIL_EVENTS = {
	signup_confirm: {
		key: 'signup_confirm',
		label: 'E-mailbevestiging aanmelding',
		description:
			'Verstuurd na het indienen van het publieke aanmeldformulier; bevat de link om het e-mailadres te bevestigen.',
		variables: ['leerling_naam', 'les_type', 'frequentie', 'prijs_per_les', 'bevestigingslink'],
		previewData: {
			leerling_naam: 'Sanne de Vries',
			les_type: 'Pianoles',
			frequentie: 'Wekelijks',
			prijs_per_les: '€ 32,50',
			bevestigingslink: 'https://example.com/signup/confirm?token=preview',
		},
	},
	signup_received: {
		key: 'signup_received',
		label: 'Bevestiging aanmelding',
		description: 'Verstuurd na e-mailbevestiging, wanneer de aanvraag in het admin-overzicht komt.',
		variables: ['leerling_naam', 'les_type', 'frequentie', 'prijs_per_les'],
		previewData: {
			leerling_naam: 'Sanne de Vries',
			les_type: 'Pianoles',
			frequentie: 'Wekelijks',
			prijs_per_les: '€ 32,50',
		},
	},
	trial_scheduled: {
		key: 'trial_scheduled',
		label: 'Proefles ingepland (leerling)',
		description: 'Verstuurd naar de leerling (of ouder) wanneer een proefles is ingepland.',
		variables: ['leerling_naam', 'docent_naam', 'les_type', 'datum', 'tijd', 'duur', 'lokaal'],
		previewData: {
			leerling_naam: 'Sanne de Vries',
			docent_naam: 'Jan Jansen',
			les_type: 'Pianoles',
			datum: '2026-06-03',
			tijd: '15:30',
			duur: '30',
			lokaal: 'Studio',
		},
	},
	trial_scheduled_teacher: {
		key: 'trial_scheduled_teacher',
		label: 'Proefles ingepland (docent)',
		description: 'Verstuurd naar de docent wanneer er een proefles voor hem/haar is ingepland.',
		variables: ['docent_naam', 'leerling_naam', 'les_type', 'datum', 'tijd', 'duur', 'lokaal'],
		previewData: {
			docent_naam: 'Jan Jansen',
			leerling_naam: 'Sanne de Vries',
			les_type: 'Pianoles',
			datum: '2026-06-03',
			tijd: '15:30',
			duur: '30',
			lokaal: 'Studio',
		},
	},
	agreement_created: {
		key: 'agreement_created',
		label: 'Overeenkomst aangemaakt (leerling)',
		description: 'Verstuurd naar de leerling zodra er een nieuwe lesovereenkomst is aangemaakt.',
		variables: [
			'leerling_naam',
			'docent_naam',
			'les_type',
			'frequentie',
			'prijs_per_les',
			'dag',
			'tijd',
			'lokaal',
			'startdatum',
			'betaalmethode',
			'betaalblok',
		],
		previewData: {
			leerling_naam: 'Sanne de Vries',
			docent_naam: 'Jan Jansen',
			les_type: 'Pianoles',
			frequentie: 'Wekelijks',
			prijs_per_les: '€ 32,50',
			dag: 'dinsdag',
			tijd: '15:30',
			lokaal: 'Studio',
			startdatum: '2026-09-01',
			betaalmethode: 'Stripe',
			betaalblok: '[Betaalmethode koppelen](https://example.com/pay)',
		},
	},
	agreement_created_teacher: {
		key: 'agreement_created_teacher',
		label: 'Overeenkomst aangemaakt (docent)',
		description: 'Verstuurd naar de docent zodra er een nieuwe lesovereenkomst met hem/haar is aangemaakt.',
		variables: [
			'docent_naam',
			'leerling_naam',
			'les_type',
			'frequentie',
			'prijs_per_les',
			'dag',
			'tijd',
			'lokaal',
			'startdatum',
			'betaalmethode',
		],
		previewData: {
			docent_naam: 'Jan Jansen',
			leerling_naam: 'Sanne de Vries',
			les_type: 'Pianoles',
			frequentie: 'Wekelijks',
			prijs_per_les: '€ 32,50',
			dag: 'dinsdag',
			tijd: '15:30',
			lokaal: 'Studio',
			startdatum: '2026-09-01',
			betaalmethode: 'Stripe',
		},
	},
} as const satisfies Record<string, EmailEventDefinition>;

export function listEmailEvents(): EmailEventDefinition[] {
	return Object.values(EMAIL_EVENTS);
}
