export type LessonFormInfoTabId = 'lesvorm' | 'tarieven' | 'vakken';

const LESSON_FORM_INFO_TABS = new Set<LessonFormInfoTabId>(['lesvorm', 'tarieven', 'vakken']);

export function isLessonFormInfoTabId(value: string): value is LessonFormInfoTabId {
	return LESSON_FORM_INFO_TABS.has(value as LessonFormInfoTabId);
}

export function parseLessonFormInfoTab(tab: string | undefined): LessonFormInfoTabId {
	if (!tab || !isLessonFormInfoTabId(tab)) return 'lesvorm';
	return tab;
}

function resolveLessonFormInfoBasePath(id: string): string {
	return `/lesson-forms/${id}`;
}

export function resolveLessonFormInfoTabRoute(id: string, tab: LessonFormInfoTabId): string {
	return `${resolveLessonFormInfoBasePath(id)}/${tab}`;
}

export function resolveLessonFormInfoTabRedirect(id: string | undefined, tabParam: string | undefined): string | null {
	if (!id || id === 'new') return null;
	const resolved = parseLessonFormInfoTab(tabParam);
	const canonical = resolveLessonFormInfoTabRoute(id, resolved);
	const current =
		tabParam === undefined ? resolveLessonFormInfoBasePath(id) : `${resolveLessonFormInfoBasePath(id)}/${tabParam}`;
	if (current === canonical) return null;
	return canonical;
}

export function buildLessonFormInfoTabItems(params: {
	optionCount: number;
	linkedSubjectCount: number;
}): { value: LessonFormInfoTabId; label: string }[] {
	return [
		{ value: 'lesvorm', label: 'Lesvorm' },
		{
			value: 'tarieven',
			label: params.optionCount > 0 ? `Tarieven & opties (${params.optionCount})` : 'Tarieven & opties',
		},
		{
			value: 'vakken',
			label:
				params.linkedSubjectCount > 0
					? `Gekoppelde vakken (${params.linkedSubjectCount})`
					: 'Gekoppelde vakken',
		},
	];
}
