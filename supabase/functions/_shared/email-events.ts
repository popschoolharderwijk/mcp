// Edge function mirror of src/lib/email/events.ts.
// Keep both files in sync when adding an event.

export interface EmailEventDefinition {
	key: string;
	label: string;
	description: string;
	variables: readonly string[];
}

const EMAIL_EVENTS: Record<string, EmailEventDefinition> = {
	signup_confirm: {
		key: 'signup_confirm',
		label: 'E-mailbevestiging aanmelding',
		description:
			'Verstuurd na het indienen van het publieke aanmeldformulier; bevat de link om het e-mailadres te bevestigen.',
		variables: ['leerling_naam', 'les_type', 'frequentie', 'prijs_per_les', 'bevestigingslink'],
	},
	signup_received: {
		key: 'signup_received',
		label: 'Bevestiging aanmelding',
		description: 'Verstuurd na e-mailbevestiging, wanneer de aanvraag in het admin-overzicht komt.',
		variables: ['leerling_naam', 'les_type', 'frequentie', 'prijs_per_les'],
	},
	trial_scheduled: {
		key: 'trial_scheduled',
		label: 'Proefles ingepland (leerling)',
		description: 'Verstuurd naar de leerling wanneer een proefles is ingepland.',
		variables: ['leerling_naam', 'docent_naam', 'les_type', 'datum', 'tijd', 'duur', 'lokaal'],
	},
	trial_scheduled_teacher: {
		key: 'trial_scheduled_teacher',
		label: 'Proefles ingepland (docent)',
		description: 'Verstuurd naar de docent wanneer er een proefles is ingepland.',
		variables: ['docent_naam', 'leerling_naam', 'les_type', 'datum', 'tijd', 'duur', 'lokaal'],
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
	},
};

export function getEmailEvent(key: string): EmailEventDefinition | null {
	return EMAIL_EVENTS[key] ?? null;
}
