export type OfferingPaymentMode = 'subscription' | 'one_off';
export type OfferingEventMode = 'recurring' | 'fixed_series';
export type EmptyClassPolicy = 'keep' | 'close';
export type OfferingSignupPolicy = 'join_class' | 'staff_assigned';

export type CourseCatalogEntry = {
	lessonType: string;
	offering: string;
	classMinAge: number | null;
	classMaxAge: number | null;
};

export type OfferingKnobs = {
	paymentMode: OfferingPaymentMode;
	minParticipants: number;
	defaultMaxParticipants: number;
	eventMode: OfferingEventMode;
	seriesLessonCount: number | null;
	emptyClassPolicy: EmptyClassPolicy;
	signupPolicy: OfferingSignupPolicy;
	minAge: number | null;
	maxAge: number | null;
};

type LessonTypeCatalogRow = {
	name: string;
	description: string | null;
	icon: string;
	color: string;
};

/** The 17-subject catalog. Import always inserts these lesson types. */
export const TARGET_LESSON_TYPES: readonly LessonTypeCatalogRow[] = [
	{ name: 'Gitaar', description: null, icon: 'LuGuitar', color: '#FF9500' },
	{ name: 'Drums', description: null, icon: 'LuDrum', color: '#DC2626' },
	{ name: 'Toetsen', description: 'Keyboard lessons', icon: 'LuPiano', color: '#3B82F6' },
	{ name: 'Zang', description: 'Learn to sing', icon: 'LuMic', color: '#EC4899' },
	{ name: 'Bas', description: null, icon: 'GiGuitarBassHead', color: '#9333EA' },
	{ name: 'Saxofoon', description: null, icon: 'GiSaxophone', color: '#FFB8A6' },
	{ name: 'Trompet', description: null, icon: 'GiTrumpet', color: '#EAB308' },
	{ name: 'DJ', description: null, icon: 'LuHeadphones', color: '#F59E0B' },
	{ name: 'Band', description: null, icon: 'HiUserGroup', color: '#6366F1' },
	{ name: 'Klankenpaleis', description: null, icon: 'LuBaby', color: '#F472B6' },
	{ name: 'Muziekclub', description: null, icon: 'LuUsers', color: '#14B8A6' },
	{ name: 'Muziekproductie', description: null, icon: 'LuAudioLines', color: '#0EA5E9' },
	{ name: 'Muziektheorie', description: null, icon: 'LuBookOpen', color: '#8B5CF6' },
	{ name: 'Podiumpresentatie', description: null, icon: 'LuMicVocal', color: '#EF4444' },
	{ name: 'Faders up', description: null, icon: 'LuSlidersHorizontal', color: '#64748B' },
	{ name: 'Anders', description: 'Maatwerk of huur', icon: 'LuCircleHelp', color: '#6B7280' },
	{ name: 'Meerdere instrumenten', description: 'Intake of combinatie', icon: 'LuLayers', color: '#78716C' },
];

function soloKnobs(overrides: Partial<OfferingKnobs> = {}): OfferingKnobs {
	return {
		paymentMode: 'subscription',
		minParticipants: 1,
		defaultMaxParticipants: 1,
		eventMode: 'recurring',
		seriesLessonCount: null,
		emptyClassPolicy: 'close',
		signupPolicy: 'staff_assigned',
		minAge: null,
		maxAge: null,
		...overrides,
	};
}

function duoKnobs(): OfferingKnobs {
	return soloKnobs({ minParticipants: 2, defaultMaxParticipants: 2 });
}

function groupKnobs(overrides: Partial<OfferingKnobs> = {}): OfferingKnobs {
	return {
		paymentMode: 'one_off',
		minParticipants: 6,
		defaultMaxParticipants: 10,
		eventMode: 'fixed_series',
		seriesLessonCount: 8,
		emptyClassPolicy: 'keep',
		signupPolicy: 'join_class',
		minAge: null,
		maxAge: null,
		...overrides,
	};
}

/** Offering knobs keyed by `${lessonType}\\0${offering}`. */
const OFFERING_KNOBS: Readonly<Record<string, OfferingKnobs>> = {
	[offeringKnobsKey('Gitaar', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Gitaar', 'Duo')]: duoKnobs(),
	[offeringKnobsKey('Gitaar', 'Kampvuurgitaar')]: groupKnobs(),
	[offeringKnobsKey('Gitaar', 'Laatbloeiers 21+')]: soloKnobs({ minAge: 21 }),
	[offeringKnobsKey('Drums', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Drums', 'Duo')]: duoKnobs(),
	[offeringKnobsKey('Drums', 'Laatbloeiers 21+')]: soloKnobs({ minAge: 21 }),
	[offeringKnobsKey('Toetsen', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Toetsen', 'Duo')]: duoKnobs(),
	[offeringKnobsKey('Toetsen', 'Laatbloeiers 21+')]: soloKnobs({ minAge: 21 }),
	[offeringKnobsKey('Zang', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Zang', 'Duo')]: duoKnobs(),
	[offeringKnobsKey('Zang', 'Zangkoor kids 8–12')]: groupKnobs({
		defaultMaxParticipants: 12,
		minAge: 8,
		maxAge: 12,
	}),
	[offeringKnobsKey('Zang', 'Zangkoor 13+')]: groupKnobs({ defaultMaxParticipants: 12, minAge: 13 }),
	[offeringKnobsKey('Zang', 'Singer/Songwriter')]: soloKnobs(),
	[offeringKnobsKey('Bas', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Saxofoon', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Trompet', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('DJ', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('DJ', 'DJ School 8–12')]: groupKnobs({ minAge: 8, maxAge: 12 }),
	[offeringKnobsKey('DJ', 'DJ School 12–16')]: groupKnobs({ minAge: 12, maxAge: 16 }),
	[offeringKnobsKey('DJ', 'DJ School 18+')]: groupKnobs({ minAge: 18 }),
	[offeringKnobsKey('DJ', 'Young Beats')]: groupKnobs(),
	[offeringKnobsKey('DJ', 'Summer school / City Beats')]: groupKnobs({ defaultMaxParticipants: 12 }),
	[offeringKnobsKey('Band', 'Spelen in een band')]: {
		paymentMode: 'subscription',
		minParticipants: 1,
		defaultMaxParticipants: 10,
		eventMode: 'recurring',
		seriesLessonCount: null,
		emptyClassPolicy: 'keep',
		signupPolicy: 'join_class',
		minAge: null,
		maxAge: null,
	},
	[offeringKnobsKey('Band', 'Laatbloeiers Band 21+')]: {
		paymentMode: 'subscription',
		minParticipants: 1,
		defaultMaxParticipants: 10,
		eventMode: 'recurring',
		seriesLessonCount: null,
		emptyClassPolicy: 'keep',
		signupPolicy: 'join_class',
		minAge: 21,
		maxAge: null,
	},
	[offeringKnobsKey('Klankenpaleis', 'tot 4 jaar')]: groupKnobs({
		minParticipants: 4,
		defaultMaxParticipants: 8,
		minAge: 0.5,
		maxAge: 4,
	}),
	[offeringKnobsKey('Klankenpaleis', '4–6 jaar')]: groupKnobs({
		minParticipants: 4,
		defaultMaxParticipants: 8,
		minAge: 4,
		maxAge: 6,
	}),
	[offeringKnobsKey('Muziekclub', 'Groep')]: groupKnobs({ defaultMaxParticipants: 12 }),
	[offeringKnobsKey('Muziekproductie', 'Groep')]: groupKnobs({
		minParticipants: 4,
		defaultMaxParticipants: 8,
	}),
	[offeringKnobsKey('Muziektheorie', 'Groep')]: groupKnobs({ defaultMaxParticipants: 12 }),
	[offeringKnobsKey('Podiumpresentatie', 'Groep')]: groupKnobs({
		minParticipants: 4,
		defaultMaxParticipants: 10,
	}),
	[offeringKnobsKey('Faders up', '1-op-1')]: soloKnobs(),
	[offeringKnobsKey('Anders', 'Maatwerk')]: soloKnobs(),
	[offeringKnobsKey('Meerdere instrumenten', 'Intake')]: soloKnobs(),
};

export function offeringKnobsKey(lessonType: string, offering: string): string {
	return `${lessonType}\0${offering}`;
}

export function getOfferingKnobs(lessonType: string, offering: string): OfferingKnobs | null {
	return OFFERING_KNOBS[offeringKnobsKey(lessonType, offering)] ?? null;
}

function parseOptionalAge(
	raw: unknown,
	field: string,
	canonical: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
	if (raw === undefined || raw === null) return { ok: true, value: null };
	if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].${field} must be a non-negative number or null`,
		};
	}
	return { ok: true, value: raw };
}

function parseCourseCatalogEntry(
	canonical: string,
	raw: unknown,
): { ok: true; value: CourseCatalogEntry } | { ok: false; error: string } {
	const record = parseCatalogRecord(canonical, raw);
	if (!record.ok) return record;
	const names = parseCatalogNames(canonical, record.value);
	if (!names.ok) return names;
	return parseCatalogAges(canonical, record.value, names.lessonType, names.offering);
}

function parseCatalogRecord(
	canonical: string,
	raw: unknown,
): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
	if (canonical.trim() === '') {
		return { ok: false, error: 'settings.json courseCatalog: canonical name must be non-empty' };
	}
	if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
		return { ok: false, error: `settings.json courseCatalog[${JSON.stringify(canonical)}] must be an object` };
	}
	return { ok: true, value: raw as Record<string, unknown> };
}

function parseCatalogNames(
	canonical: string,
	record: Record<string, unknown>,
): { ok: true; lessonType: string; offering: string } | { ok: false; error: string } {
	const lessonType = requiredCatalogString(record.lessonType);
	if (!lessonType) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].lessonType must be a non-empty string`,
		};
	}
	const offering = requiredCatalogString(record.offering);
	if (!offering) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].offering must be a non-empty string`,
		};
	}
	return validateCatalogNames(canonical, lessonType, offering);
}

function requiredCatalogString(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	if (trimmed === '') return null;
	return trimmed;
}

function validateCatalogNames(
	canonical: string,
	lessonType: string,
	offering: string,
): { ok: true; lessonType: string; offering: string } | { ok: false; error: string } {
	if (!TARGET_LESSON_TYPES.some((row) => row.name === lessonType)) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].lessonType ${JSON.stringify(lessonType)} is not one of the 17 subjects`,
		};
	}
	if (getOfferingKnobs(lessonType, offering) == null) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}] offering ${JSON.stringify(offering)} is not defined for ${JSON.stringify(lessonType)}`,
		};
	}
	return { ok: true, lessonType, offering };
}

function parseCatalogAges(
	canonical: string,
	record: Record<string, unknown>,
	lessonType: string,
	offering: string,
): { ok: true; value: CourseCatalogEntry } | { ok: false; error: string } {
	const classMinAge = parseOptionalAge(record.classMinAge, 'classMinAge', canonical);
	if (!classMinAge.ok) return classMinAge;
	const classMaxAge = parseOptionalAge(record.classMaxAge, 'classMaxAge', canonical);
	if (!classMaxAge.ok) return classMaxAge;
	if (catalogAgesOutOfOrder(classMinAge.value, classMaxAge.value)) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}] classMinAge must be <= classMaxAge`,
		};
	}
	return {
		ok: true,
		value: { lessonType, offering, classMinAge: classMinAge.value, classMaxAge: classMaxAge.value },
	};
}

function catalogAgesOutOfOrder(minAge: number | null, maxAge: number | null): boolean {
	if (minAge == null) return false;
	if (maxAge == null) return false;
	return minAge > maxAge;
}

/** Validate raw `courseCatalog` (canonical course name → lesson type + offering + optional class ages). */
export function parseCourseCatalog(
	raw: unknown,
): { ok: true; value: Record<string, CourseCatalogEntry> } | { ok: false; error: string } {
	if (raw === undefined) {
		return { ok: true, value: {} };
	}
	if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
		return { ok: false, error: 'settings.json courseCatalog must be an object' };
	}
	const value: Record<string, CourseCatalogEntry> = {};
	for (const [canonical, entryRaw] of Object.entries(raw as Record<string, unknown>)) {
		const parsed = parseCourseCatalogEntry(canonical, entryRaw);
		if (!parsed.ok) return parsed;
		value[canonical] = parsed.value;
	}
	return { ok: true, value };
}

function lookupCourseCatalogEntry(
	catalog: Record<string, CourseCatalogEntry>,
	canonicalName: string,
): CourseCatalogEntry | null {
	return catalog[canonicalName] ?? null;
}

/**
 * Resolve a Mongo course name through season aliases (when enabled) and the catalog map.
 */
export function resolveCourseCatalog(params: {
	courseName: string;
	useLessonTypeAliases: boolean;
	sourceToCanonical: ReadonlyMap<string, string>;
	courseCatalog: Record<string, CourseCatalogEntry>;
}): { ok: true; canonical: string; entry: CourseCatalogEntry } | { ok: false; error: string } {
	let canonical = params.courseName;
	if (params.useLessonTypeAliases) {
		const aliased = params.sourceToCanonical.get(params.courseName);
		if (aliased == null) {
			return {
				ok: false,
				error: `Course name ${JSON.stringify(params.courseName)} is not listed in settings.json lessonTypeAliases`,
			};
		}
		canonical = aliased;
	}
	const entry = lookupCourseCatalogEntry(params.courseCatalog, canonical);
	if (entry == null) {
		return {
			ok: false,
			error: `Course name ${JSON.stringify(canonical)} is not listed in settings.json courseCatalog`,
		};
	}
	return { ok: true, canonical, entry };
}

/** Mongo maxparticipants when present and >= 1; otherwise the offering default. */
export function resolveOfferingMaxParticipants(mongoMax: number | null, knobs: OfferingKnobs): number {
	if (mongoMax != null && Number.isFinite(mongoMax) && mongoMax >= 1) {
		return Math.trunc(mongoMax);
	}
	return knobs.defaultMaxParticipants;
}

export function offeringOptionMapKey(courseOid: string, durationMinutes: number, frequency: string): string {
	return `${courseOid}:${durationMinutes}:${frequency}`;
}
