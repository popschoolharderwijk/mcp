export type LessonTypeInfoTabId = 'lestype' | 'lesvormen';

const LESSON_TYPE_INFO_TABS = new Set<LessonTypeInfoTabId>(['lestype', 'lesvormen']);

export function isLessonTypeInfoTabId(value: string): value is LessonTypeInfoTabId {
	return LESSON_TYPE_INFO_TABS.has(value as LessonTypeInfoTabId);
}

export function parseLessonTypeInfoTab(tab: string | undefined): LessonTypeInfoTabId {
	if (!tab || !isLessonTypeInfoTabId(tab)) return 'lestype';
	return tab;
}

function resolveLessonTypeInfoBasePath(id: string): string {
	return `/lesson-types/${id}`;
}

export function resolveLessonTypeInfoTabRoute(id: string, tab: LessonTypeInfoTabId): string {
	return `${resolveLessonTypeInfoBasePath(id)}/${tab}`;
}

/** When the URL tab is missing or invalid, return the canonical path to redirect to. */
export function resolveLessonTypeInfoTabRedirect(id: string | undefined, tabParam: string | undefined): string | null {
	if (!id || id === 'new') return null;
	const resolved = parseLessonTypeInfoTab(tabParam);
	const canonical = resolveLessonTypeInfoTabRoute(id, resolved);
	const current =
		tabParam === undefined ? resolveLessonTypeInfoBasePath(id) : `${resolveLessonTypeInfoBasePath(id)}/${tabParam}`;
	if (current === canonical) return null;
	return canonical;
}

export function buildLessonTypeInfoTabItems(params: {
	lessonFormsCount: number;
}): { value: LessonTypeInfoTabId; label: string }[] {
	return [
		{ value: 'lestype', label: 'Lestype' },
		{
			value: 'lesvormen',
			label: params.lessonFormsCount > 0 ? `Lesvormen (${params.lessonFormsCount})` : 'Lesvormen',
		},
	];
}
