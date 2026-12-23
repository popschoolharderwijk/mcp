import { LuPlus } from 'react-icons/lu';
import { Navigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { PageTabs, PageTabsContent } from '@/components/ui/page-tabs';
import { isLessonFormInfoTabId } from '@/lib/lesson-forms/lessonFormInfoTabsHelpers';
import { LessonFormCard } from '@/pages/lesson-form-info/LessonFormCard';
import { LessonFormSubjectsPanel } from '@/pages/lesson-form-info/LessonFormSubjectsPanel';
import { useLessonFormInfoPage } from '@/pages/lesson-form-info/useLessonFormInfoPage';
import { LessonTypeOptionDeleteDialog } from '@/pages/lesson-type-info/LessonTypeOptionDeleteDialog';
import { LessonTypeOptionEditDialog } from '@/pages/lesson-type-info/LessonTypeOptionEditDialog';

type LessonFormInfoVm = ReturnType<typeof useLessonFormInfoPage>;

function lessonFormCard(vm: LessonFormInfoVm, submitLabel: string, savingLabel: string) {
	return (
		<LessonFormCard
			form={vm.form}
			setForm={vm.setForm}
			onSubmit={() => void vm.saveForm()}
			canSubmit
			submitting={vm.saving}
			submitLabel={submitLabel}
			savingLabel={savingLabel}
		/>
	);
}

function LessonFormInfoCreateView({ vm }: { vm: LessonFormInfoVm }) {
	return (
		<div className="space-y-6">
			<PageHeader
				title={vm.title}
				subtitle="Maak eerst de lesvorm aan. Daarna kun je tarieven en vakken koppelen."
			/>
			<div className="max-w-3xl">{lessonFormCard(vm, 'Toevoegen', 'Toevoegen...')}</div>
		</div>
	);
}

function LessonFormTarievenPanel({ vm }: { vm: LessonFormInfoVm }) {
	const { options } = vm;
	return (
		<div className="space-y-4">
			<div className="flex justify-end">
				<Button type="button" onClick={options.addOption}>
					<LuPlus className="mr-2 h-4 w-4" />
					Optie toevoegen
				</Button>
			</div>
			<DataTable
				data={options.sortedOptionsForm}
				columns={options.optionColumns}
				getRowKey={options.getOptionRowKey}
				emptyMessage="Nog geen opties. Voeg duur, frequentie en tarieven toe."
				paginated={false}
				rowActions={{
					onEdit: options.setEditingOption,
					onDelete: options.setOptionToDelete,
				}}
			/>
			{options.editingOption && (
				<LessonTypeOptionEditDialog
					editingOption={options.editingOption}
					onClose={() => options.setEditingOption(null)}
					optionModalForm={options.optionModalForm}
					setOptionModalForm={options.setOptionModalForm}
					onSave={() => void options.saveOptionInModal()}
					saving={options.saving}
				/>
			)}
			{options.optionToDelete && (
				<LessonTypeOptionDeleteDialog
					optionToDelete={options.optionToDelete}
					onClose={() => options.setOptionToDelete(null)}
					onConfirm={() => void options.confirmRemoveOption()}
					saving={options.saving}
				/>
			)}
		</div>
	);
}

function LessonFormInfoEditView({ vm }: { vm: LessonFormInfoVm }) {
	return (
		<div className="space-y-6">
			<PageHeader title={vm.title} subtitle="Schoolbrede vorm, tarieven en gekoppelde vakken." />
			<PageTabs
				value={vm.activeTab ?? 'lesvorm'}
				onValueChange={vm.onTabChange}
				isTabId={isLessonFormInfoTabId}
				items={vm.tabItems}
				keepAlive
			>
				<PageTabsContent value="lesvorm" panelWidth="1/2">
					{lessonFormCard(vm, 'Opslaan', 'Opslaan...')}
				</PageTabsContent>
				<PageTabsContent value="tarieven">
					<LessonFormTarievenPanel vm={vm} />
				</PageTabsContent>
				<PageTabsContent value="vakken">
					<LessonFormSubjectsPanel
						subjects={vm.subjects}
						onToggleLinked={(subject) => void vm.toggleSubjectLinked(subject)}
						onToggleActive={(subject) => void vm.toggleSubjectActive(subject)}
						saving={vm.subjectsSaving}
					/>
				</PageTabsContent>
			</PageTabs>
		</div>
	);
}

type LessonFormInfoViewState = 'redirect' | 'loading' | 'content';

function lessonFormInfoMissingAccess(vm: LessonFormInfoVm): boolean {
	return !vm.authLoading && !vm.hasAccess;
}

function lessonFormInfoEditPending(vm: LessonFormInfoVm): boolean {
	if (!vm.isEditMode) return false;
	if (vm.loading) return true;
	if (!vm.lessonForm) return true;
	return vm.activeTab == null;
}

function resolveLessonFormInfoViewState(vm: LessonFormInfoVm): LessonFormInfoViewState {
	if (lessonFormInfoMissingAccess(vm)) return 'redirect';
	if (lessonFormInfoEditPending(vm)) return 'loading';
	return 'content';
}

function lessonFormInfoRedirect(vm: LessonFormInfoVm) {
	if (resolveLessonFormInfoViewState(vm) === 'redirect') return <Navigate to="/" replace />;
	if (vm.tabRedirectTo) return <Navigate to={vm.tabRedirectTo} replace />;
	return null;
}

function lessonFormInfoLoadingSkeleton(vm: LessonFormInfoVm) {
	if (resolveLessonFormInfoViewState(vm) !== 'loading') return null;
	return <PageSkeleton variant={vm.isEditMode ? 'header-and-tabs' : 'header-and-cards'} />;
}

function lessonFormInfoReadyView(vm: LessonFormInfoVm) {
	if (!vm.isEditMode) return <LessonFormInfoCreateView vm={vm} />;
	return <LessonFormInfoEditView vm={vm} />;
}

export default function LessonFormInfo() {
	const vm = useLessonFormInfoPage();
	const redirect = lessonFormInfoRedirect(vm);
	if (redirect) return redirect;
	const loading = lessonFormInfoLoadingSkeleton(vm);
	if (loading) return loading;
	return lessonFormInfoReadyView(vm);
}
