import type { IconType } from 'react-icons';
import {
	LuBookOpen,
	LuCalendar,
	LuCalendarOff,
	LuChartBar,
	LuClipboardList,
	LuDoorOpen,
	LuFingerprint,
	LuFlaskConical,
	LuFolderOpen,
	LuGraduationCap,
	LuInbox,
	LuLandmark,
	LuLayoutDashboard,
	LuLightbulb,
	LuMail,
	LuMegaphone,
	LuMusic2,
	LuSettings,
	LuShieldAlert,
	LuShieldCheck,
	LuUser,
	LuUserCog,
	LuUsers,
	LuWallet,
} from 'react-icons/lu';

/**
 * Single source for nav identity: label + icon + optional page description per item.
 * Use these everywhere (sidebar, breadcrumbs, page titles, PageShell descriptions,
 * dashboard, command palette) so names and blurbs cannot drift.
 */
const NAV_ITEMS = {
	agenda: { label: 'Agenda', icon: LuCalendar },
	dashboard: { label: 'Dashboard', icon: LuLayoutDashboard, description: 'Je lessen' },
	users: {
		label: 'Gebruikers',
		icon: LuUserCog,
		description: 'Beheer alle gebruikers en hun rollen',
	},
	lessonTypes: {
		label: 'Lestypen',
		icon: LuMusic2,
		description: 'Beheer alle lestypen en hun configuratie',
	},
	lessonForms: {
		label: 'Lesvormen',
		icon: LuUsers,
		description: 'Beheer schoolbrede lesvormen, tarieven en gekoppelde vakken',
	},
	rooms: {
		label: 'Lokalen',
		icon: LuDoorOpen,
		description: 'Beheer de lokalen en hun instellingen',
	},
	projects: { label: 'Projecten', icon: LuFolderOpen, description: 'Beheer alle projecten' },
	settings: {
		label: 'Instellingen',
		icon: LuSettings,
		description: 'Schooljaar, lesvrije periodes, agenda, tarieven, e-mailtemplates en overige siteconfiguratie',
	},
	adminSection: { label: 'Beheer', icon: LuShieldCheck },
	administrationSection: { label: 'Administratie', icon: LuLandmark },
	teachers: {
		label: 'Docenten',
		icon: LuGraduationCap,
		description: 'Beheer alle docenten en hun profielgegevens',
	},
	availability: {
		label: 'Beschikbaarheid',
		icon: LuCalendar,
		description: 'Bekijk de beschikbaarheid van alle docenten',
	},
	myLessonTypes: {
		label: 'Lestypen',
		icon: LuMusic2,
		description: 'Beheer de lestypen die jij geeft',
	},
	myAvailability: {
		label: 'Beschikbaarheid',
		icon: LuCalendar,
		description: 'Beheer je eigen beschikbaarheid',
	},
	myAccount: {
		label: 'Mijn account',
		icon: LuUser,
		description: 'Persoonlijke gegevens, voorkeuren en accountinstellingen',
	},
	myStatistics: {
		label: 'Mijn statistieken',
		icon: LuChartBar,
		description: 'Overzicht van je lesactiviteiten',
	},
	students: {
		label: 'Leerlingen',
		icon: LuUsers,
		description: 'Beheer alle leerlingen en hun gegevens',
	},
	myStudents: {
		label: 'Leerlingen',
		icon: LuUsers,
		description:
			'Overzicht van alle leerlingen met overeenkomsten bij jou. Klik op een rij om de leerling te openen.',
	},
	agreements: {
		label: 'Overeenkomsten',
		icon: LuClipboardList,
		description: 'Overeenkomsten tussen leerlingen en docenten',
	},
	mandates: {
		label: 'Machtigingen',
		icon: LuWallet,
		description: 'Overzicht van Stripe-machtigingen voor overeenkomsten.',
	},
	lessonGroups: {
		label: 'Klassen',
		icon: LuUsers,
		description: 'Beheer klassen en hun deelnemers',
	},
	signupRequests: {
		label: 'Aanmeldingen',
		icon: LuInbox,
		description: 'Beheer openstaande en afgehandelde aanmeldingen',
	},
	trialLessons: {
		label: 'Proeflessen',
		icon: LuFlaskConical,
		description: 'Overzicht van ingeplande proeflessen',
	},
	myTrial: {
		label: 'Mijn proefles',
		icon: LuFlaskConical,
		description: 'Bekijk je proefles en geef aan of je verder wilt',
	},
	reports: {
		label: 'Rapportage',
		icon: LuChartBar,
		description: 'Urenrapportage per docent, lestype en leeftijdscategorie',
	},
	noLessonPeriods: { label: 'Lesvrije periodes', icon: LuCalendarOff },
	emailTemplates: { label: 'E-mailtemplates', icon: LuMail },
	announcements: {
		label: 'Nieuwsberichten',
		icon: LuMegaphone,
		description: 'Plaats berichten die getoond worden op het dashboard van docenten en/of leerlingen',
	},
	manual: { label: 'Handleiding', icon: LuBookOpen },
	tips: { label: 'Tips', icon: LuLightbulb },
	accountPersonal: { label: 'Gegevens', icon: LuUser },
	accountAddress: { label: 'Adres', icon: LuUser },
	accountParent: { label: 'Ouder/voogd', icon: LuUsers },
	accountAppearance: { label: 'Weergave', icon: LuSettings },
	accountSecurity: { label: 'Beveiliging', icon: LuFingerprint },
	accountDanger: { label: 'Account verwijderen', icon: LuShieldAlert },
} as const satisfies Record<string, { label: string; icon: IconType; description?: string }>;

export type NavLabelKey = keyof typeof NAV_ITEMS;

type NavLabelMap = { [K in NavLabelKey]: (typeof NAV_ITEMS)[K]['label'] };
type NavIconMap = { [K in NavLabelKey]: (typeof NAV_ITEMS)[K]['icon'] };
/** NAV_ITEMS keys that define a page description. */
export type NavDescriptionKey = {
	[K in NavLabelKey]: (typeof NAV_ITEMS)[K] extends { description: string } ? K : never;
}[NavLabelKey];
type NavDescriptionMap = { [K in NavDescriptionKey]: string };

const NAV_ITEM_KEYS = Object.keys(NAV_ITEMS) as NavLabelKey[];

/** Convenience map: `NAV_LABELS.students` → `'Leerlingen'`. Derived from `NAV_ITEMS`. */
export const NAV_LABELS = Object.fromEntries(NAV_ITEM_KEYS.map((key) => [key, NAV_ITEMS[key].label])) as NavLabelMap;

/** Convenience map: `NAV_ICONS.students` → icon component. Derived from `NAV_ITEMS`. */
export const NAV_ICONS = Object.fromEntries(NAV_ITEM_KEYS.map((key) => [key, NAV_ITEMS[key].icon])) as NavIconMap;

/** Convenience map: `NAV_DESCRIPTIONS.settings` → page blurb. Only keys that define a description. */
export const NAV_DESCRIPTIONS = Object.fromEntries(
	NAV_ITEM_KEYS.filter((key) => 'description' in NAV_ITEMS[key]).map((key) => [
		key,
		(NAV_ITEMS[key] as { description: string }).description,
	]),
) as NavDescriptionMap;
