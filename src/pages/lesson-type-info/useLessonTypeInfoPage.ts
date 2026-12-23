import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import {
	setLessonTypeLessonFormActive,
	setLessonTypeLessonFormLinked,
} from '@/lib/lesson-forms/lessonTypeLessonFormLinks';
import {
	resolveLessonTypeInfoAccess,
	resolveLessonTypeInfoEditMode,
	resolveLessonTypeTitle,
} from '@/lib/lesson-types/lessonTypeInfoPageHelpers';
import {
	buildLessonTypeInfoTabItems,
	type LessonTypeInfoTabId,
	parseLessonTypeInfoTab,
	resolveLessonTypeInfoTabRedirect,
	resolveLessonTypeInfoTabRoute,
} from '@/lib/lesson-types/lessonTypeInfoTabsHelpers';
import type { LessonTypeLinkedFormRow } from '@/pages/lesson-type-info/LessonTypeLinkedFormsPanel';
import { useLessonTypeLoader } from '@/pages/lesson-type-info/useLessonTypeLoader';
import { useLessonTypeSubmit } from '@/pages/lesson-type-info/useLessonTypeSubmit';

function lessonTypeInfoTabRedirect(
	isEditMode: boolean,
	id: string | undefined,
	tab: string | undefined,
): string | null {
	if (!isEditMode) return null;
	return resolveLessonTypeInfoTabRedirect(id, tab);
}

function resolveLessonTypeInfoActiveTab(
	isEditMode: boolean,
	tabRedirectTo: string | null,
	tab: string | undefined,
): LessonTypeInfoTabId | null {
	if (!isEditMode || tabRedirectTo) return null;
	return parseLessonTypeInfoTab(tab);
}

export function useLessonTypeInfoPage() {
	const { id, tab } = useParams<{ id: string; tab: string }>();
	const navigate = useNavigate();
	const { isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();
	const { setBreadcrumbSuffix } = useBreadcrumb();

	const isEditMode = resolveLessonTypeInfoEditMode(id);
	const hasAccess = resolveLessonTypeInfoAccess(isAdmin, isSiteAdmin);
	const tabRedirectTo = lessonTypeInfoTabRedirect(isEditMode, id, tab);
	const activeTab = resolveLessonTypeInfoActiveTab(isEditMode, tabRedirectTo, tab);

	const loader = useLessonTypeLoader({ id, isEditMode, authLoading });
	const [saving, setSaving] = useState(false);

	const submit = useLessonTypeSubmit({
		isEditMode,
		lessonType: loader.lessonType,
		form: loader.form,
		setSaving,
		saving,
	});

	useEffect(() => {
		if (!isEditMode || !loader.lessonType) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix([{ label: loader.lessonType.name }]);
		return () => setBreadcrumbSuffix([]);
	}, [isEditMode, loader.lessonType, setBreadcrumbSuffix]);

	const lessonTypeTitle = useMemo(
		() => resolveLessonTypeTitle(loader.form.name, isEditMode, loader.lessonType?.name),
		[isEditMode, loader.form.name, loader.lessonType?.name],
	);

	const tabItems = useMemo(
		() =>
			buildLessonTypeInfoTabItems({
				lessonFormsCount: loader.linkedForms.filter((form) => form.linked).length,
			}),
		[loader.linkedForms],
	);

	const onTabChange = useCallback(
		(nextTab: LessonTypeInfoTabId) => {
			if (!id) return;
			navigate(resolveLessonTypeInfoTabRoute(id, nextTab), { replace: true });
		},
		[id, navigate],
	);

	const toggleLinked = useCallback(
		async (form: LessonTypeLinkedFormRow) => {
			if (!loader.lessonType) return;
			loader.setLinkSaving(true);
			const ok = await setLessonTypeLessonFormLinked({
				lessonTypeId: loader.lessonType.id,
				lessonFormId: form.id,
				linked: !form.linked,
			});
			loader.setLinkSaving(false);
			if (ok) await loader.reloadLinkedForms();
		},
		[loader],
	);

	const toggleActive = useCallback(
		async (form: LessonTypeLinkedFormRow) => {
			if (!loader.lessonType || !form.linked) return;
			loader.setLinkSaving(true);
			const ok = await setLessonTypeLessonFormActive({
				lessonTypeId: loader.lessonType.id,
				lessonFormId: form.id,
				isActive: !form.link_is_active,
			});
			loader.setLinkSaving(false);
			if (ok) await loader.reloadLinkedForms();
		},
		[loader],
	);

	return {
		authLoading,
		hasAccess,
		isEditMode,
		id,
		tabRedirectTo,
		activeTab,
		tabItems,
		onTabChange,
		loading: loader.loading,
		lessonType: loader.lessonType,
		linkedForms: loader.linkedForms,
		form: loader.form,
		setForm: loader.setForm,
		lessonTypeTitle,
		saving,
		submit,
		linkSaving: loader.linkSaving,
		toggleLinked,
		toggleActive,
	};
}
