import { Navigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { resolveLessonTypeInfoViewState } from '@/lib/lesson-types/lessonTypeInfoPageHelpers';
import { isLessonTypeInfoTabId } from '@/lib/lesson-types/lessonTypeInfoTabsHelpers';
import { LessonTypeFormCard } from '@/pages/lesson-type-info/LessonTypeFormCard';
import { LessonTypeLinkedFormsPanel } from '@/pages/lesson-type-info/LessonTypeLinkedFormsPanel';
import { useLessonTypeInfoPage } from '@/pages/lesson-type-info/useLessonTypeInfoPage';

type LessonTypeInfoVm = ReturnType<typeof useLessonTypeInfoPage>;

function lessonTypeInfoFormCard(vm: LessonTypeInfoVm) {
	return (
		<LessonTypeFormCard
			form={vm.form}
			setForm={vm.setForm}
			onSubmit={vm.submit.handleSubmit}
			canSubmit={vm.submit.canSubmit}
			submitting={vm.saving}
			submitLabel={vm.submit.submitLabel}
			savingLabel={vm.submit.savingLabel}
		/>
	);
}

function LessonTypeInfoCreateView({ vm }: { vm: LessonTypeInfoVm }) {
	return (
		<div className="space-y-6">
			<PageHeader
				title={vm.lessonTypeTitle}
				subtitle="Maak eerst het vak aan. Daarna kun je schoolbrede lesvormen koppelen."
			/>
			<div className="max-w-3xl">{lessonTypeInfoFormCard(vm)}</div>
		</div>
	);
}

function LessonTypeInfoEditView({ vm }: { vm: LessonTypeInfoVm }) {
	return (
		<div className="space-y-6">
			<PageHeader title={vm.lessonTypeTitle} subtitle="Het vak en de gekoppelde schoolbrede lesvormen." />
			<PageTabs
				value={vm.activeTab ?? 'lestype'}
				onValueChange={vm.onTabChange}
				isTabId={isLessonTypeInfoTabId}
				items={vm.tabItems}
				keepAlive
			>
				<PageTabsContent value="lestype" panelWidth="1/2">
					{lessonTypeInfoFormCard(vm)}
				</PageTabsContent>
				<PageTabsContent value="lesvormen">
					<LessonTypeLinkedFormsPanel
						forms={vm.linkedForms}
						onToggleLinked={(form) => void vm.toggleLinked(form)}
						onToggleActive={(form) => void vm.toggleActive(form)}
						saving={vm.linkSaving}
					/>
				</PageTabsContent>
			</PageTabs>
		</div>
	);
}

function lessonTypeInfoPageViewState(vm: LessonTypeInfoVm) {
	return resolveLessonTypeInfoViewState({
		authLoading: vm.authLoading,
		hasAccess: vm.hasAccess,
		isEditMode: vm.isEditMode,
		loading: vm.loading,
		id: vm.id,
		hasLessonType: Boolean(vm.lessonType),
	});
}

function lessonTypeInfoRedirect(vm: LessonTypeInfoVm) {
	if (lessonTypeInfoPageViewState(vm) === 'redirect') return <Navigate to="/" replace />;
	if (vm.tabRedirectTo) return <Navigate to={vm.tabRedirectTo} replace />;
	return null;
}

function lessonTypeInfoTabPending(vm: LessonTypeInfoVm): boolean {
	if (!vm.isEditMode) return false;
	return vm.activeTab == null;
}

function lessonTypeInfoLoadingSkeleton(vm: LessonTypeInfoVm) {
	if (lessonTypeInfoPageViewState(vm) === 'loading') {
		return <PageSkeleton variant={vm.isEditMode ? 'header-and-tabs' : 'header-and-cards'} />;
	}
	if (lessonTypeInfoTabPending(vm)) {
		return <PageSkeleton variant="header-and-tabs" />;
	}
	return null;
}

function lessonTypeInfoReadyView(vm: LessonTypeInfoVm) {
	if (!vm.isEditMode) return <LessonTypeInfoCreateView vm={vm} />;
	return <LessonTypeInfoEditView vm={vm} />;
}

export default function LessonTypeInfo() {
	const vm = useLessonTypeInfoPage();
	const redirect = lessonTypeInfoRedirect(vm);
	if (redirect) return redirect;
	const loading = lessonTypeInfoLoadingSkeleton(vm);
	if (loading) return loading;
	return lessonTypeInfoReadyView(vm);
}
