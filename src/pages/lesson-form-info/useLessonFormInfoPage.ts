import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import {
	buildLessonFormInfoTabItems,
	type LessonFormInfoTabId,
	parseLessonFormInfoTab,
	resolveLessonFormInfoTabRedirect,
	resolveLessonFormInfoTabRoute,
} from '@/lib/lesson-forms/lessonFormInfoTabsHelpers';
import {
	setLessonTypeLessonFormActive,
	setLessonTypeLessonFormLinked,
} from '@/lib/lesson-forms/lessonTypeLessonFormLinks';
import type { LessonFormSubjectRow } from '@/pages/lesson-form-info/LessonFormSubjectsPanel';
import { useLessonFormLoader } from '@/pages/lesson-form-info/useLessonFormLoader';
import { useLessonFormOptions } from '@/pages/lesson-form-info/useLessonFormOptions';
import { useLessonFormSubmit } from '@/pages/lesson-form-info/useLessonFormSubmit';
import type { LessonFormPaymentMode, LessonFormRow } from '@/types/lesson-agreements';

function resolveLessonFormInfoAccess(isAdmin: boolean, isSiteAdmin: boolean): boolean {
	return isAdmin || isSiteAdmin;
}

function resolveLessonFormInfoEditMode(id: string | undefined): boolean {
	return Boolean(id) && id !== 'new';
}

function lessonFormIdOrNull(lessonForm: LessonFormRow | null): string | null {
	return lessonForm?.id ?? null;
}

function lessonFormPaymentModeOrFallback(
	lessonForm: LessonFormRow | null,
	fallbackPaymentMode: LessonFormPaymentMode,
): LessonFormPaymentMode {
	return lessonForm?.payment_mode ?? fallbackPaymentMode;
}

function lessonFormOptionsHookParams(
	lessonForm: LessonFormRow | null,
	fallbackPaymentMode: LessonFormPaymentMode,
	isEditMode: boolean,
) {
	return {
		lessonFormId: lessonFormIdOrNull(lessonForm),
		paymentMode: lessonFormPaymentModeOrFallback(lessonForm, fallbackPaymentMode),
		isEditMode,
	};
}

function lessonFormInfoTabRedirect(
	isEditMode: boolean,
	id: string | undefined,
	tab: string | undefined,
): string | null {
	if (!isEditMode) return null;
	return resolveLessonFormInfoTabRedirect(id, tab);
}

function resolveLessonFormInfoActiveTab(
	isEditMode: boolean,
	tabRedirectTo: string | null,
	tab: string | undefined,
): LessonFormInfoTabId | null {
	if (!isEditMode || tabRedirectTo) return null;
	return parseLessonFormInfoTab(tab);
}

function resolveLessonFormTitle(formName: string, isEditMode: boolean, existingName: string | undefined): string {
	const trimmedName = formName.trim();
	if (trimmedName.length > 0) return trimmedName;
	if (isEditMode) return existingName ?? 'Lesvorm';
	return 'Nieuwe lesvorm';
}

function countLinkedSubjects(subjects: LessonFormSubjectRow[]): number {
	return subjects.filter((subject) => subject.linked).length;
}

function applyLessonFormBreadcrumb(
	isEditMode: boolean,
	lessonFormName: string | undefined,
	setBreadcrumbSuffix: (items: { label: string }[]) => void,
): () => void {
	if (!isEditMode || !lessonFormName) {
		setBreadcrumbSuffix([]);
		return () => setBreadcrumbSuffix([]);
	}
	setBreadcrumbSuffix([{ label: lessonFormName }]);
	return () => setBreadcrumbSuffix([]);
}

function navigateLessonFormTab(
	id: string | undefined,
	nextTab: LessonFormInfoTabId,
	navigate: (path: string, options: { replace: boolean }) => void,
) {
	if (!id) return;
	navigate(resolveLessonFormInfoTabRoute(id, nextTab), { replace: true });
}

async function toggleLinkedSubject(
	lessonFormId: string | undefined,
	subject: LessonFormSubjectRow,
	setSubjectsSaving: (saving: boolean) => void,
	reloadSubjects: () => Promise<void>,
) {
	if (!lessonFormId) return;
	setSubjectsSaving(true);
	const ok = await setLessonTypeLessonFormLinked({
		lessonTypeId: subject.id,
		lessonFormId,
		linked: !subject.linked,
	});
	setSubjectsSaving(false);
	if (ok) await reloadSubjects();
}

async function toggleActiveSubject(
	lessonFormId: string | undefined,
	subject: LessonFormSubjectRow,
	setSubjectsSaving: (saving: boolean) => void,
	reloadSubjects: () => Promise<void>,
) {
	if (!lessonFormId || !subject.linked) return;
	setSubjectsSaving(true);
	const ok = await setLessonTypeLessonFormActive({
		lessonTypeId: subject.id,
		lessonFormId,
		isActive: !subject.link_is_active,
	});
	setSubjectsSaving(false);
	if (ok) await reloadSubjects();
}

export function useLessonFormInfoPage() {
	const { id, tab } = useParams<{ id: string; tab: string }>();
	const navigate = useNavigate();
	const { isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();
	const { setBreadcrumbSuffix } = useBreadcrumb();
	const hasAccess = resolveLessonFormInfoAccess(isAdmin, isSiteAdmin);
	const isEditMode = resolveLessonFormInfoEditMode(id);
	const tabRedirectTo = lessonFormInfoTabRedirect(isEditMode, id, tab);
	const activeTab = resolveLessonFormInfoActiveTab(isEditMode, tabRedirectTo, tab);

	const loader = useLessonFormLoader({ id, isEditMode, authLoading, hasAccess });
	const [saving, setSaving] = useState(false);
	const submit = useLessonFormSubmit({
		isEditMode,
		lessonForm: loader.lessonForm,
		form: loader.form,
		setLessonForm: loader.setLessonForm,
		setForm: loader.setForm,
		setSaving,
	});

	const options = useLessonFormOptions(
		lessonFormOptionsHookParams(loader.lessonForm, loader.form.payment_mode, isEditMode),
	);

	useEffect(() => {
		return applyLessonFormBreadcrumb(isEditMode, loader.lessonForm?.name, setBreadcrumbSuffix);
	}, [isEditMode, loader.lessonForm, setBreadcrumbSuffix]);

	const tabItems = useMemo(
		() =>
			buildLessonFormInfoTabItems({
				optionCount: options.options.length,
				linkedSubjectCount: countLinkedSubjects(loader.subjects),
			}),
		[loader.subjects, options.options.length],
	);

	const onTabChange = useCallback(
		(nextTab: LessonFormInfoTabId) => {
			navigateLessonFormTab(id, nextTab, navigate);
		},
		[id, navigate],
	);

	const toggleSubjectLinked = (subject: LessonFormSubjectRow) =>
		toggleLinkedSubject(loader.lessonForm?.id, subject, loader.setSubjectsSaving, loader.reloadSubjects);

	const toggleSubjectActive = (subject: LessonFormSubjectRow) =>
		toggleActiveSubject(loader.lessonForm?.id, subject, loader.setSubjectsSaving, loader.reloadSubjects);

	const title = resolveLessonFormTitle(loader.form.name, isEditMode, loader.lessonForm?.name);

	return {
		authLoading,
		hasAccess,
		isEditMode,
		tabRedirectTo,
		activeTab,
		loading: loader.loading,
		lessonForm: loader.lessonForm,
		form: loader.form,
		setForm: loader.setForm,
		saving,
		subjects: loader.subjects,
		subjectsSaving: loader.subjectsSaving,
		options,
		tabItems,
		onTabChange,
		saveForm: submit.saveForm,
		toggleSubjectLinked,
		toggleSubjectActive,
		title,
	};
}
