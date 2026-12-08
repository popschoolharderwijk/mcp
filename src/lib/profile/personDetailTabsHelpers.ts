export type PersonDetailTabId =
	| 'profile'
	| 'address'
	| 'lesson-types'
	| 'agreements'
	| 'availability'
	| 'agenda'
	| 'danger';

const PERSON_DETAIL_TABS = new Set<PersonDetailTabId>([
	'profile',
	'address',
	'lesson-types',
	'agreements',
	'availability',
	'agenda',
	'danger',
]);

const DEFAULT_PERSON_DETAIL_TAB: PersonDetailTabId = 'profile';

/** Own-profile base path; default tab uses this path with no extra segment. */
export const OWN_PROFILE_BASE_PATH = '/profile';

export function isOwnProfileBasePath(basePath: string): boolean {
	return basePath === OWN_PROFILE_BASE_PATH;
}

export function isPersonDetailTabId(value: string): value is PersonDetailTabId {
	return PERSON_DETAIL_TABS.has(value as PersonDetailTabId);
}

type PersonDetailTabParseOptions = {
	includeAgenda?: boolean;
	includeDanger?: boolean;
	/** Teacher-only tabs: lesson-types, agreements, availability. */
	includeTeacherTabs?: boolean;
};

const TEACHER_ONLY_TABS = new Set<PersonDetailTabId>(['lesson-types', 'agreements', 'availability']);

export function parsePersonDetailTab(
	tab: string | undefined,
	options?: PersonDetailTabParseOptions,
): PersonDetailTabId {
	const includeAgenda = options?.includeAgenda ?? true;
	const includeDanger = options?.includeDanger ?? false;
	const includeTeacherTabs = options?.includeTeacherTabs ?? false;
	if (!tab || !isPersonDetailTabId(tab)) return DEFAULT_PERSON_DETAIL_TAB;
	if (!includeAgenda && tab === 'agenda') return DEFAULT_PERSON_DETAIL_TAB;
	if (!includeDanger && tab === 'danger') return DEFAULT_PERSON_DETAIL_TAB;
	if (!includeTeacherTabs && TEACHER_ONLY_TABS.has(tab)) return DEFAULT_PERSON_DETAIL_TAB;
	return tab;
}

export function resolvePersonDetailTabRoute(basePath: string, tab: PersonDetailTabId): string {
	if (isOwnProfileBasePath(basePath) && tab === DEFAULT_PERSON_DETAIL_TAB) {
		return OWN_PROFILE_BASE_PATH;
	}
	return `${basePath}/${tab}`;
}

/** When the URL tab is missing or invalid, return the canonical path to redirect to. */
export function resolvePersonDetailTabRedirect(
	basePath: string,
	tabParam: string | undefined,
	options?: PersonDetailTabParseOptions,
): string | null {
	const resolved = parsePersonDetailTab(tabParam, options);
	const canonical = resolvePersonDetailTabRoute(basePath, resolved);
	const current = tabParam === undefined ? basePath : `${basePath}/${tabParam}`;
	if (current === canonical) return null;
	return canonical;
}

export function buildPersonDetailPath(basePath: string, tab: PersonDetailTabId = DEFAULT_PERSON_DETAIL_TAB): string {
	return resolvePersonDetailTabRoute(basePath, tab);
}

const PERSON_DANGER_TAB_ITEM = {
	value: 'danger' as const,
	label: 'Account',
	tone: 'destructive' as const,
};

export function appendPersonDangerTabItem<T extends { value: string; label: string }>(
	items: T[],
	includeDanger: boolean,
): Array<T | typeof PERSON_DANGER_TAB_ITEM> {
	if (!includeDanger) return items;
	return [...items, PERSON_DANGER_TAB_ITEM];
}

type PersonDetailTabOptions = { includeAgenda?: boolean; includeDanger?: boolean };

type PersonDetailTabItem = { value: PersonDetailTabId; label: string };

function buildBasePersonDetailTabItems(): PersonDetailTabItem[] {
	return [
		{ value: 'profile', label: 'Profiel' },
		{ value: 'address', label: 'Adres' },
	];
}

function finalizePersonDetailTabItems(items: PersonDetailTabItem[], options?: PersonDetailTabOptions) {
	const includeAgenda = options?.includeAgenda ?? true;
	const includeDanger = options?.includeDanger ?? false;
	if (includeAgenda) {
		items.push({ value: 'agenda', label: 'Agenda' });
	}
	return appendPersonDangerTabItem(items, includeDanger);
}

export function buildPersonDetailTabItems(options?: PersonDetailTabOptions) {
	return finalizePersonDetailTabItems(buildBasePersonDetailTabItems(), options);
}

export type PersonDetailTabsVariant = 'full' | 'peek';

/** Page shell: agenda fills the main viewport; other tabs use normal document flow. */
export function resolvePersonDetailPageShellClass(activeTab: string): string {
	return activeTab === 'agenda' ? 'flex h-full min-h-0 flex-col gap-6' : 'space-y-6';
}

/** Shared page vs peek shell classes for person detail tab strips. */
export function resolvePersonDetailTabsLayout(variant: PersonDetailTabsVariant = 'full') {
	const isPeek = variant === 'peek';
	return {
		isPeek,
		panelWidth: (isPeek ? 'full' : '1/2') as 'full' | '1/2',
		tabsClassName: 'flex min-h-0 flex-1 flex-col gap-2',
		formPanelClassName: isPeek ? 'mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain' : undefined,
		agendaPanelClassName: 'mt-0 flex min-h-0 flex-1 flex-col overflow-hidden',
		agendaLayout: 'embedded' as const,
	};
}

export function buildAgreementsTabLabel(agreementsCount: number): string {
	return `Lesovereenkomsten (${agreementsCount})`;
}

function buildAvailabilityTabLabel(availabilityCount: number): string {
	return `Beschikbaarheid (${availabilityCount})`;
}

function buildLessonTypesTabLabel(lessonTypesCount: number): string {
	return `Lestypen (${lessonTypesCount})`;
}

export function resolvePersonDetailIncludeDanger(params: {
	isPeek: boolean;
	isOwnProfile: boolean;
	canManageDelete: boolean;
	isSelf?: boolean;
}): boolean {
	if (params.isPeek || params.isOwnProfile || !params.canManageDelete) return false;
	if (params.isSelf) return false;
	return true;
}

export function resolveShowPersonDangerTab(
	includeDanger: boolean,
	isPeek: boolean,
	onDeleteClick: (() => void) | undefined,
): onDeleteClick is () => void {
	return Boolean(includeDanger && !isPeek && onDeleteClick);
}

export function buildTeacherDetailTabItems(
	lessonTypesCount: number,
	agreementsCount: number,
	availabilityCount: number,
	options?: PersonDetailTabOptions,
) {
	return finalizePersonDetailTabItems(
		[
			...buildBasePersonDetailTabItems(),
			{ value: 'lesson-types', label: buildLessonTypesTabLabel(lessonTypesCount) },
			{ value: 'agreements', label: buildAgreementsTabLabel(agreementsCount) },
			{ value: 'availability', label: buildAvailabilityTabLabel(availabilityCount) },
		],
		options,
	);
}
