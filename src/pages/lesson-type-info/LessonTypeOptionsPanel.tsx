import type { Dispatch, SetStateAction } from 'react';
import { LuPlus } from 'react-icons/lu';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Label } from '@/components/ui/label';
import { PageShell } from '@/components/ui/page-shell';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatOfferingSummary } from '@/lib/lesson-types/offeringDisplayHelpers';
import { cn } from '@/lib/utils';
import { LessonTypeOptionDeleteDialog } from '@/pages/lesson-type-info/LessonTypeOptionDeleteDialog';
import { LessonTypeOptionEditDialog } from '@/pages/lesson-type-info/LessonTypeOptionEditDialog';
import type { OptionModalFormState, OptionRowWithKey } from '@/pages/lesson-type-info/types';
import type { OfferingRow } from '@/types/lesson-agreements';

interface LessonTypeOptionsPanelProps {
	offerings: OfferingRow[];
	selectedOfferingId: string | null;
	onSelectOffering: (offeringId: string) => void;
	onAddOffering: () => void;
	canManageOfferings: boolean;
	sortedOptionsForm: OptionRowWithKey[];
	optionColumns: DataTableColumn<OptionRowWithKey>[];
	getOptionRowKey: (opt: OptionRowWithKey) => string;
	onAddOption: () => void;
	onEditOption: (opt: OptionRowWithKey) => void;
	onDeleteOption: (opt: OptionRowWithKey) => void;
	editingOption: OptionRowWithKey | null;
	onCloseEditModal: () => void;
	optionModalForm: OptionModalFormState;
	setOptionModalForm: Dispatch<SetStateAction<OptionModalFormState>>;
	onSaveOption: () => void;
	optionToDelete: OptionRowWithKey | null;
	onCloseDeleteDialog: () => void;
	onConfirmDelete: () => void;
	saving: boolean;
}

function lessonTypeOptionsPanelDescription(selectedOffering: OfferingRow | null): string {
	if (!selectedOffering) return 'Kies eerst een aanbod om lesopties in te stellen.';
	return `Duur, frequentie en tarieven voor ${selectedOffering.name}.`;
}

function lessonTypeOptionsEmptyMessage(selectedOffering: OfferingRow | null): string {
	if (!selectedOffering) return 'Nog geen aanbod. Voeg eerst een aanbod toe.';
	return 'Nog geen opties. Klik op Optie toevoegen.';
}

function LessonTypeOptionDialogs({
	optionToDelete,
	onCloseDeleteDialog,
	onConfirmDelete,
	editingOption,
	onCloseEditModal,
	optionModalForm,
	setOptionModalForm,
	onSaveOption,
	saving,
}: {
	optionToDelete: OptionRowWithKey | null;
	onCloseDeleteDialog: () => void;
	onConfirmDelete: () => void;
	editingOption: OptionRowWithKey | null;
	onCloseEditModal: () => void;
	optionModalForm: OptionModalFormState;
	setOptionModalForm: Dispatch<SetStateAction<OptionModalFormState>>;
	onSaveOption: () => void;
	saving: boolean;
}) {
	return (
		<>
			{optionToDelete ? (
				<LessonTypeOptionDeleteDialog
					optionToDelete={optionToDelete}
					onClose={onCloseDeleteDialog}
					onConfirm={onConfirmDelete}
					saving={saving}
				/>
			) : null}
			{editingOption ? (
				<LessonTypeOptionEditDialog
					editingOption={editingOption}
					onClose={onCloseEditModal}
					optionModalForm={optionModalForm}
					setOptionModalForm={setOptionModalForm}
					onSave={onSaveOption}
					saving={saving}
				/>
			) : null}
		</>
	);
}

function LessonTypeOptionsPanelActions({
	canManageOfferings,
	offeringsCount,
	canAddOption,
	onAddOffering,
	onAddOption,
}: {
	canManageOfferings: boolean;
	offeringsCount: number;
	canAddOption: boolean;
	onAddOffering: () => void;
	onAddOption: () => void;
}) {
	return (
		<div className="flex flex-wrap gap-2">
			{canManageOfferings && offeringsCount === 0 && (
				<Button type="button" variant="outline" onClick={onAddOffering}>
					<LuPlus className="mr-1 h-4 w-4" />
					Aanbod toevoegen
				</Button>
			)}
			<Button type="button" onClick={onAddOption} disabled={!canAddOption}>
				<LuPlus className="mr-1 h-4 w-4" />
				Optie toevoegen
			</Button>
		</div>
	);
}

function OfferingPicker({
	offerings,
	selectedOfferingId,
	onSelectOffering,
}: {
	offerings: OfferingRow[];
	selectedOfferingId: string | null;
	onSelectOffering: (offeringId: string) => void;
}) {
	if (offerings.length <= 1) return null;
	if (offerings.length >= 6) return <OfferingPickerSelect {...{ offerings, selectedOfferingId, onSelectOffering }} />;
	return (
		<OfferingPickerRadios
			offerings={offerings}
			selectedOfferingId={selectedOfferingId}
			onSelectOffering={onSelectOffering}
		/>
	);
}

function OfferingPickerSelect({
	offerings,
	selectedOfferingId,
	onSelectOffering,
}: {
	offerings: OfferingRow[];
	selectedOfferingId: string | null;
	onSelectOffering: (offeringId: string) => void;
}) {
	return (
		<div className="mb-4 max-w-md space-y-2">
			<Label htmlFor="offering-select">Aanbod</Label>
			<Select value={selectedOfferingId ?? undefined} onValueChange={onSelectOffering}>
				<SelectTrigger id="offering-select">
					<SelectValue placeholder="Kies een aanbod" />
				</SelectTrigger>
				<SelectContent>
					{offerings.map((offering) => (
						<SelectItem key={offering.id} value={offering.id}>
							{offering.name}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

function OfferingPickerRadios({
	offerings,
	selectedOfferingId,
	onSelectOffering,
}: {
	offerings: OfferingRow[];
	selectedOfferingId: string | null;
	onSelectOffering: (offeringId: string) => void;
}) {
	return (
		<fieldset className="mb-4 space-y-2">
			<legend className="text-sm font-medium">Aanbod</legend>
			<RadioGroup
				value={selectedOfferingId ?? undefined}
				onValueChange={onSelectOffering}
				className="grid gap-3 sm:grid-cols-2"
				aria-label="Aanbod kiezen"
			>
				{offerings.map((offering) => (
					<OfferingPickerRadioRow
						key={offering.id}
						offering={offering}
						selected={offering.id === selectedOfferingId}
					/>
				))}
			</RadioGroup>
		</fieldset>
	);
}

function OfferingPickerRadioRow({ offering, selected }: { offering: OfferingRow; selected: boolean }) {
	return (
		<label
			htmlFor={`offering-pick-${offering.id}`}
			className={cn(
				'flex cursor-pointer items-start gap-3 rounded-lg border p-3',
				selected ? 'border-primary bg-accent' : 'border-border bg-background',
			)}
		>
			<RadioGroupItem value={offering.id} id={`offering-pick-${offering.id}`} className="mt-0.5" />
			<span className="min-w-0">
				<span className="block font-medium">{offering.name}</span>
				<span className="mt-0.5 block text-xs text-muted-foreground">{formatOfferingSummary(offering)}</span>
			</span>
		</label>
	);
}

function LessonTypeSingleOfferingSummary({
	selectedOffering,
	offeringCount,
}: {
	selectedOffering: OfferingRow | null;
	offeringCount: number;
}) {
	if (!selectedOffering) return null;
	if (offeringCount !== 1) return null;
	return <p className="mb-4 text-sm text-muted-foreground">{formatOfferingSummary(selectedOffering)}</p>;
}

export function LessonTypeOptionsPanel(props: LessonTypeOptionsPanelProps) {
	return <LessonTypeOptionsPanelLayout panel={props} />;
}

function LessonTypeOptionsPanelLayout({ panel }: { panel: LessonTypeOptionsPanelProps }) {
	return (
		<>
			<LessonTypeOptionsPanelShell panel={panel} />
			<LessonTypeOptionDialogs
				optionToDelete={panel.optionToDelete}
				onCloseDeleteDialog={panel.onCloseDeleteDialog}
				onConfirmDelete={panel.onConfirmDelete}
				editingOption={panel.editingOption}
				onCloseEditModal={panel.onCloseEditModal}
				optionModalForm={panel.optionModalForm}
				setOptionModalForm={panel.setOptionModalForm}
				onSaveOption={panel.onSaveOption}
				saving={panel.saving}
			/>
		</>
	);
}

function selectedOfferingFromList(offerings: OfferingRow[], selectedOfferingId: string | null): OfferingRow | null {
	const selectedOffering = offerings.find((offering) => offering.id === selectedOfferingId);
	if (!selectedOffering) return null;
	return selectedOffering;
}

function LessonTypeOptionsPanelShell({ panel }: { panel: LessonTypeOptionsPanelProps }) {
	const selectedOffering = selectedOfferingFromList(panel.offerings, panel.selectedOfferingId);
	const canAddOption = Boolean(panel.selectedOfferingId);

	return (
		<PageShell
			title="Lesopties"
			description={lessonTypeOptionsPanelDescription(selectedOffering)}
			actions={
				<LessonTypeOptionsPanelActions
					canManageOfferings={panel.canManageOfferings}
					offeringsCount={panel.offerings.length}
					canAddOption={canAddOption}
					onAddOffering={panel.onAddOffering}
					onAddOption={panel.onAddOption}
				/>
			}
		>
			<OfferingPicker
				offerings={panel.offerings}
				selectedOfferingId={panel.selectedOfferingId}
				onSelectOffering={panel.onSelectOffering}
			/>
			<LessonTypeSingleOfferingSummary
				selectedOffering={selectedOffering}
				offeringCount={panel.offerings.length}
			/>
			<DataTable<OptionRowWithKey>
				data={panel.sortedOptionsForm}
				columns={panel.optionColumns}
				getRowKey={panel.getOptionRowKey}
				emptyMessage={lessonTypeOptionsEmptyMessage(selectedOffering)}
				paginated={false}
				initialSortColumn="duration_minutes"
				initialSortDirection="asc"
				rowActions={{
					onEdit: panel.onEditOption,
					onDelete: panel.onDeleteOption,
				}}
				compactRows
				tableClassName="min-w-[40rem]"
			/>
		</PageShell>
	);
}
