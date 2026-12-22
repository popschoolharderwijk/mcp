import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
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
import { useLessonTypeLoader } from '@/pages/lesson-type-info/useLessonTypeLoader';
import { useLessonTypeOfferingModal } from '@/pages/lesson-type-info/useLessonTypeOfferingModal';
import { useLessonTypeOptionModal } from '@/pages/lesson-type-info/useLessonTypeOptionModal';
import { useLessonTypeBreadcrumb, useLessonTypeOptionsTable } from '@/pages/lesson-type-info/useLessonTypeOptionsTable';
import { useLessonTypeSubmit } from '@/pages/lesson-type-info/useLessonTypeSubmit';
import type { OfferingRow } from '@/types/lesson-agreements';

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

	const optionsTable = useLessonTypeOptionsTable({
		optionsForm: loader.optionsForm,
		setOptionsForm: loader.setOptionsForm,
	});

	const offeringModal = useLessonTypeOfferingModal({
		lessonTypeId: loader.lessonType?.id,
		offerings: loader.offerings,
		setOfferings: loader.setOfferings,
		selectedOfferingId: loader.selectedOfferingId,
		setSelectedOfferingId: loader.setSelectedOfferingId,
	});

	const optionModal = useLessonTypeOptionModal({
		isEditMode,
		lessonType: loader.lessonType,
		offeringId: loader.selectedOfferingId,
		optionsForm: loader.optionsForm,
		setOptionsForm: loader.setOptionsForm,
		setOptions: loader.setOptions,
		findOptionIndex: optionsTable.findOptionIndex,
		removeOption: optionsTable.removeOption,
		setSaving,
	});

	const submit = useLessonTypeSubmit({
		isEditMode,
		lessonType: loader.lessonType,
		form: loader.form,
		optionsForm: loader.optionsForm,
		options: loader.options,
		offeringId: loader.selectedOfferingId,
		setSaving,
		saving,
	});

	useLessonTypeBreadcrumb(isEditMode, loader.lessonType?.name, setBreadcrumbSuffix);

	const lessonTypeTitle = useMemo(
		() => resolveLessonTypeTitle(loader.form.name, isEditMode, loader.lessonType?.name),
		[isEditMode, loader.form.name, loader.lessonType?.name],
	);

	const tabItems = useMemo(
		() =>
			buildLessonTypeInfoTabItems({
				offeringsCount: loader.offerings.length,
			}),
		[loader.offerings.length],
	);

	const onTabChange = useCallback(
		(nextTab: LessonTypeInfoTabId) => {
			if (!id) return;
			navigate(resolveLessonTypeInfoTabRoute(id, nextTab), { replace: true });
		},
		[id, navigate],
	);

	const openOfferingOptions = useCallback(
		(offering: OfferingRow) => {
			loader.setSelectedOfferingId(offering.id);
			if (!id) return;
			navigate(resolveLessonTypeInfoTabRoute(id, 'opties'), { replace: true });
		},
		[id, loader.setSelectedOfferingId, navigate],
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
		openOfferingOptions,
		loading: loader.loading,
		lessonType: loader.lessonType,
		offerings: loader.offerings,
		selectedOfferingId: loader.selectedOfferingId,
		setSelectedOfferingId: loader.setSelectedOfferingId,
		offeringModal,
		form: loader.form,
		setForm: loader.setForm,
		sortedOptionsForm: optionsTable.sortedOptionsForm,
		optionColumns: optionsTable.optionColumns,
		getOptionRowKey: optionsTable.getOptionRowKey,
		lessonTypeTitle,
		saving,
		submit,
		optionModal,
	};
}
