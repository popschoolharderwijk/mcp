export type LessonFormPaymentMode = 'subscription' | 'one_off';
export type LessonFormEventMode = 'recurring' | 'fixed_series';
export type EmptyClassPolicy = 'keep' | 'close';
export type LessonFormSignupPolicy = 'join_class' | 'staff_assigned';

export type CourseCatalogEntry = {
	lessonType: string;
	lessonForm: string;
	classMinAge: number | null;
	classMaxAge: number | null;
};

export type LessonFormKnobs = {
	paymentMode: LessonFormPaymentMode;
	minParticipants: number;
	defaultMaxParticipants: number;
	eventMode: LessonFormEventMode;
	seriesLessonCount: number | null;
	emptyClassPolicy: EmptyClassPolicy;
	signupPolicy: LessonFormSignupPolicy;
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
	{ name: 'Trompet', description: null, icon: 'LuMusic', color: '#F97316' },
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

function withDerivedPolicies(knobs: Omit<LessonFormKnobs, 'emptyClassPolicy' | 'signupPolicy'>): LessonFormKnobs {
	if (knobs.paymentMode === 'one_off' && knobs.eventMode === 'fixed_series') {
		return { ...knobs, emptyClassPolicy: 'keep', signupPolicy: 'join_class' };
	}
	return { ...knobs, emptyClassPolicy: 'close', signupPolicy: 'staff_assigned' };
}

function soloKnobs(
	overrides: Partial<Omit<LessonFormKnobs, 'emptyClassPolicy' | 'signupPolicy'>> = {},
): LessonFormKnobs {
	return withDerivedPolicies({
		paymentMode: 'subscription',
		minParticipants: 1,
		defaultMaxParticipants: 1,
		eventMode: 'recurring',
		seriesLessonCount: null,
		minAge: null,
		maxAge: null,
		...overrides,
	});
}

function duoKnobs(): LessonFormKnobs {
	return soloKnobs({ minParticipants: 2, defaultMaxParticipants: 2 });
}

function groupKnobs(
	overrides: Partial<Omit<LessonFormKnobs, 'emptyClassPolicy' | 'signupPolicy'>> = {},
): LessonFormKnobs {
	return withDerivedPolicies({
		paymentMode: 'one_off',
		minParticipants: 6,
		defaultMaxParticipants: 10,
		eventMode: 'fixed_series',
		seriesLessonCount: 8,
		minAge: null,
		maxAge: null,
		...overrides,
	});
}

function bandKnobs(
	overrides: Partial<Omit<LessonFormKnobs, 'emptyClassPolicy' | 'signupPolicy'>> = {},
): LessonFormKnobs {
	return withDerivedPolicies({
		paymentMode: 'subscription',
		minParticipants: 1,
		defaultMaxParticipants: 10,
		eventMode: 'recurring',
		seriesLessonCount: null,
		minAge: null,
		maxAge: null,
		...overrides,
	});
}

/** School-wide knobs keyed by lesson form name. */
const LESSON_FORM_KNOBS: Readonly<Record<string, LessonFormKnobs>> = {
	Privé: soloKnobs(),
	Duo: duoKnobs(),
	Trio: soloKnobs({ minParticipants: 3, defaultMaxParticipants: 3 }),
	Laatbloeiers: soloKnobs({ minAge: 21 }),
	Bandcoaching: bandKnobs(),
	'Laatbloeiers Band': bandKnobs({ minAge: 21 }),
	Kampvuurgitaar: groupKnobs(),
	'Popkids 8–12': groupKnobs({ defaultMaxParticipants: 12, minAge: 8, maxAge: 12 }),
	'Popkoor 12–18': groupKnobs({ defaultMaxParticipants: 12, minAge: 12, maxAge: 18 }),
	'Popkoor 18+': groupKnobs({ defaultMaxParticipants: 12, minAge: 18 }),
	'DJ School 8–12': groupKnobs({ minAge: 8, maxAge: 12 }),
	'DJ School 12–16': groupKnobs({ minAge: 12, maxAge: 16 }),
	'DJ School 18+': groupKnobs({ minAge: 18 }),
	'Young Beats': groupKnobs(),
	'Summer school / City Beats': groupKnobs({ defaultMaxParticipants: 12 }),
	'Klankenpaleis tot 4 jaar': groupKnobs({
		minParticipants: 4,
		defaultMaxParticipants: 8,
		minAge: 0.5,
		maxAge: 4,
	}),
	'Klankenpaleis 4–6 jaar': groupKnobs({
		minParticipants: 4,
		defaultMaxParticipants: 8,
		minAge: 4,
		maxAge: 6,
	}),
	'De Muziekclub': groupKnobs({ defaultMaxParticipants: 12 }),
	Muziekproductie: groupKnobs({ minParticipants: 4, defaultMaxParticipants: 8 }),
	Muziektheorie: groupKnobs({ defaultMaxParticipants: 12 }),
	Podiumpresentatie: groupKnobs({ minParticipants: 4, defaultMaxParticipants: 10 }),
	Maatwerk: soloKnobs(),
	Intake: soloKnobs(),
	'Singer/Songwriter': soloKnobs(),
};

export function getLessonFormKnobs(lessonForm: string): LessonFormKnobs | null {
	return LESSON_FORM_KNOBS[lessonForm] ?? null;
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
	return parseCatalogAges(canonical, record.value, names.lessonType, names.lessonForm);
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
): { ok: true; lessonType: string; lessonForm: string } | { ok: false; error: string } {
	const lessonType = requiredCatalogString(record.lessonType);
	if (!lessonType) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].lessonType must be a non-empty string`,
		};
	}
	const lessonForm = requiredCatalogString(record.lessonForm);
	if (!lessonForm) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].lessonForm must be a non-empty string`,
		};
	}
	return validateCatalogNames(canonical, lessonType, lessonForm);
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
	lessonForm: string,
): { ok: true; lessonType: string; lessonForm: string } | { ok: false; error: string } {
	if (!TARGET_LESSON_TYPES.some((row) => row.name === lessonType)) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}].lessonType ${JSON.stringify(lessonType)} is not one of the 17 subjects`,
		};
	}
	if (getLessonFormKnobs(lessonForm) == null) {
		return {
			ok: false,
			error: `settings.json courseCatalog[${JSON.stringify(canonical)}] lessonForm ${JSON.stringify(lessonForm)} is not a known school-wide form`,
		};
	}
	return { ok: true, lessonType, lessonForm };
}

function parseCatalogAges(
	canonical: string,
	record: Record<string, unknown>,
	lessonType: string,
	lessonForm: string,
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
		value: { lessonType, lessonForm, classMinAge: classMinAge.value, classMaxAge: classMaxAge.value },
	};
}

function catalogAgesOutOfOrder(minAge: number | null, maxAge: number | null): boolean {
	if (minAge == null) return false;
	if (maxAge == null) return false;
	return minAge > maxAge;
}

/** Validate raw `courseCatalog` (canonical course name → lesson type + lesson form + optional class ages). */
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

/** Mongo maxparticipants when present and >= 1; otherwise the form default. */
export function resolveLessonFormMaxParticipants(mongoMax: number | null, knobs: LessonFormKnobs): number {
	if (mongoMax != null && Number.isFinite(mongoMax) && mongoMax >= 1) {
		return Math.trunc(mongoMax);
	}
	return knobs.defaultMaxParticipants;
}

export function lessonFormOptionMapKey(ownerKey: string, durationMinutes: number, frequency: string): string {
	return `${ownerKey}:${durationMinutes}:${frequency}`;
}
