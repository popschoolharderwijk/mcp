import { Navigate } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { resolveLessonTypeInfoViewState } from '@/lib/lesson-types/lessonTypeInfoPageHelpers';
import { isLessonTypeInfoTabId } from '@/lib/lesson-types/lessonTypeInfoTabsHelpers';
import { LessonTypeFormCard } from '@/pages/lesson-type-info/LessonTypeFormCard';
import { LessonTypeOfferingEditDialog } from '@/pages/lesson-type-info/LessonTypeOfferingEditDialog';
import { LessonTypeOfferingsPanel } from '@/pages/lesson-type-info/LessonTypeOfferingsPanel';
import { LessonTypeOptionsPanel } from '@/pages/lesson-type-info/LessonTypeOptionsPanel';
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

function lessonTypeInfoOfferingDialog(vm: LessonTypeInfoVm) {
	return (
		<LessonTypeOfferingEditDialog
			open={vm.offeringModal.open}
			isEditing={Boolean(vm.offeringModal.editingId)}
			form={vm.offeringModal.form}
			setForm={vm.offeringModal.setForm}
			onClose={vm.offeringModal.close}
			onSave={vm.offeringModal.save}
			saving={vm.offeringModal.saving}
		/>
	);
}

function LessonTypeInfoCreateView({ vm }: { vm: LessonTypeInfoVm }) {
	return (
		<div className="space-y-6">
			<PageHeader
				title={vm.lessonTypeTitle}
				subtitle="Maak eerst het vak aan. Daarna kun je aanbod en lesopties toevoegen."
			/>
			<div className="max-w-3xl">{lessonTypeInfoFormCard(vm)}</div>
		</div>
	);
}

function LessonTypeInfoEditView({ vm }: { vm: LessonTypeInfoVm }) {
	return (
		<div className="space-y-6">
			<PageHeader
				title={vm.lessonTypeTitle}
				subtitle="Het vak, het aanbod dat je verkoopt, en de lesopties per aanbod."
			/>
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
				<PageTabsContent value="aanbod">
					<LessonTypeOfferingsPanel
						offerings={vm.offerings}
						canManageOfferings={vm.isEditMode}
						onAddOffering={vm.offeringModal.openCreate}
						onEditOffering={vm.offeringModal.openEdit}
						onOpenOptions={vm.openOfferingOptions}
					/>
				</PageTabsContent>
				<PageTabsContent value="opties">
					<LessonTypeOptionsPanel
						offerings={vm.offerings}
						selectedOfferingId={vm.selectedOfferingId}
						onSelectOffering={vm.setSelectedOfferingId}
						onAddOffering={vm.offeringModal.openCreate}
						canManageOfferings={vm.isEditMode}
						sortedOptionsForm={vm.sortedOptionsForm}
						optionColumns={vm.optionColumns}
						getOptionRowKey={vm.getOptionRowKey}
						onAddOption={vm.optionModal.addOption}
						onEditOption={vm.optionModal.setEditingOption}
						onDeleteOption={vm.optionModal.setOptionToDelete}
						editingOption={vm.optionModal.editingOption}
						onCloseEditModal={() => vm.optionModal.setEditingOption(null)}
						optionModalForm={vm.optionModal.optionModalForm}
						setOptionModalForm={vm.optionModal.setOptionModalForm}
						onSaveOption={vm.optionModal.saveOptionInModal}
						optionToDelete={vm.optionModal.optionToDelete}
						onCloseDeleteDialog={() => vm.optionModal.setOptionToDelete(null)}
						onConfirmDelete={vm.optionModal.confirmRemoveOption}
						saving={vm.saving}
					/>
				</PageTabsContent>
			</PageTabs>
			{lessonTypeInfoOfferingDialog(vm)}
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
