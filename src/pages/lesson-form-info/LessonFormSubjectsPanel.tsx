import { LessonFormLinkCheckbox } from '@/components/lesson-forms/LessonFormLinkCheckbox';
import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { LessonTypeBadge } from '@/components/ui/lesson-type-badge';
import type { LessonTypeRow } from '@/types/lesson-agreements';

export type LessonFormSubjectRow = LessonTypeRow & {
	linked: boolean;
	link_is_active: boolean;
};

interface LessonFormSubjectsPanelProps {
	subjects: LessonFormSubjectRow[];
	onToggleLinked: (subject: LessonFormSubjectRow) => void;
	onToggleActive: (subject: LessonFormSubjectRow) => void;
	saving: boolean;
}

export function LessonFormSubjectsPanel({
	subjects,
	onToggleLinked,
	onToggleActive,
	saving,
}: LessonFormSubjectsPanelProps) {
	const columns: DataTableColumn<LessonFormSubjectRow>[] = [
		{
			key: 'name',
			label: 'Vak',
			sortable: true,
			sortValue: (subject) => subject.name.toLowerCase(),
			render: (subject) => (
				<div className="flex items-center gap-3">
					<LessonTypeBadge lessonType={subject} showName={false} />
					<span className="font-medium">{subject.name}</span>
				</div>
			),
		},
		{
			key: 'status',
			label: 'Vakstatus',
			sortable: true,
			sortValue: (subject) => (subject.is_active ? 1 : 0),
			render: (subject) => <ActiveStatusIndicator active={subject.is_active} />,
		},
		{
			key: 'linked',
			label: 'Gekoppeld',
			sortable: true,
			sortValue: (subject) => (subject.linked ? 1 : 0),
			render: (subject) => (
				<LessonFormLinkCheckbox
					id={`lesson-form-subject-link-${subject.id}`}
					checked={subject.linked}
					disabled={saving}
					label={subject.linked ? 'Ja' : 'Nee'}
					onChange={() => onToggleLinked(subject)}
				/>
			),
		},
		{
			key: 'link_is_active',
			label: 'Koppeling',
			sortable: true,
			sortValue: (subject) => (subject.link_is_active ? 1 : 0),
			render: (subject) =>
				subject.linked ? (
					<LessonFormLinkCheckbox
						id={`lesson-form-subject-active-${subject.id}`}
						checked={subject.link_is_active}
						disabled={saving}
						label={subject.link_is_active ? 'Actief' : 'Inactief'}
						onChange={() => onToggleActive(subject)}
					/>
				) : (
					<span className="text-muted-foreground">—</span>
				),
		},
	];

	return (
		<DataTable
			data={subjects}
			columns={columns}
			getRowKey={(subject) => subject.id}
			emptyMessage="Geen lestypen gevonden"
			paginated={false}
			initialSortColumn="name"
			initialSortDirection="asc"
		/>
	);
}
