import { Link } from 'react-router-dom';
import { LessonFormLinkCheckbox } from '@/components/lesson-forms/LessonFormLinkCheckbox';
import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { formatLessonFormSummary } from '@/lib/lesson-forms/lessonFormDisplayHelpers';
import type { LessonFormRow } from '@/types/lesson-agreements';

export type LessonTypeLinkedFormRow = LessonFormRow & {
	linked: boolean;
	link_is_active: boolean;
};

interface LessonTypeLinkedFormsPanelProps {
	forms: LessonTypeLinkedFormRow[];
	onToggleLinked: (form: LessonTypeLinkedFormRow) => void;
	onToggleActive: (form: LessonTypeLinkedFormRow) => void;
	saving: boolean;
}

const LINKED_FORM_COLUMNS: DataTableColumn<LessonTypeLinkedFormRow>[] = [
	{
		key: 'name',
		label: 'Lesvorm',
		sortable: true,
		sortValue: (form) => form.name.toLowerCase(),
		render: (form) => (
			<div className="min-w-0">
				<Link to={`/lesson-forms/${form.id}`} className="font-medium hover:underline">
					{form.name}
				</Link>
				<p className="text-xs text-muted-foreground">{formatLessonFormSummary(form)}</p>
			</div>
		),
	},
	{
		key: 'status',
		label: 'Lesvormstatus',
		sortable: true,
		sortValue: (form) => (form.is_active ? 1 : 0),
		render: (form) => <ActiveStatusIndicator active={form.is_active} />,
	},
];

export function LessonTypeLinkedFormsPanel({
	forms,
	onToggleLinked,
	onToggleActive,
	saving,
}: LessonTypeLinkedFormsPanelProps) {
	const columns: DataTableColumn<LessonTypeLinkedFormRow>[] = [
		...LINKED_FORM_COLUMNS,
		{
			key: 'linked',
			label: 'Gekoppeld',
			sortable: true,
			sortValue: (form) => (form.linked ? 1 : 0),
			render: (form) => (
				<LessonFormLinkCheckbox
					id={`lesson-type-form-link-${form.id}`}
					checked={form.linked}
					disabled={saving}
					label={form.linked ? 'Ja' : 'Nee'}
					onChange={() => onToggleLinked(form)}
				/>
			),
		},
		{
			key: 'link_is_active',
			label: 'Koppeling',
			sortable: true,
			sortValue: (form) => (form.link_is_active ? 1 : 0),
			render: (form) =>
				form.linked ? (
					<LessonFormLinkCheckbox
						id={`lesson-type-form-active-${form.id}`}
						checked={form.link_is_active}
						disabled={saving}
						label={form.link_is_active ? 'Actief' : 'Inactief'}
						onChange={() => onToggleActive(form)}
					/>
				) : (
					<span className="text-muted-foreground">—</span>
				),
		},
	];

	return (
		<DataTable
			data={forms}
			columns={columns}
			getRowKey={(form) => form.id}
			emptyMessage="Nog geen lesvormen. Maak eerst een lesvorm aan."
			paginated={false}
			initialSortColumn="name"
			initialSortDirection="asc"
		/>
	);
}
