import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import type { DataTableColumn } from '@/components/ui/data-table';
import {
	DataTableDateTimeCell,
	DataTableDbDateCell,
	dataTableDateColumnClass,
} from '@/components/ui/data-table-date-cell';
import { LessonTypeBadgeList } from '@/components/ui/lesson-type-badge-list';
import { UserDisplayStatic } from '@/components/ui/user-display';
import type { TeacherWithLessonTypes } from '@/types/teachers';

export function buildTeachersColumns(): DataTableColumn<TeacherWithLessonTypes>[] {
	return [
		{
			key: 'teacher',
			label: 'Docent',
			sortable: true,
			render: (t) => <UserDisplayStatic profile={t} showEmail />,
			className: 'min-w-0',
		},
		{
			key: 'phone_number',
			label: 'Telefoonnummer',
			sortable: true,
			render: (t) => <span className="text-muted-foreground">{t.phone_number || '-'}</span>,
			className: 'text-muted-foreground w-36',
		},
		{
			key: 'lesson_types',
			label: 'Lestypen',
			sortable: false,
			render: (t) => <LessonTypeBadgeList lessonTypes={t.lesson_types.map(({ id, name }) => ({ id, name }))} />,
			className: 'w-[28%] min-w-0',
		},
		{
			key: 'coc_issued_on',
			label: 'VOG',
			sortable: false,
			render: (t) => <DataTableDbDateCell value={t.coc_issued_on} />,
			className: dataTableDateColumnClass('w-28'),
		},
		{
			key: 'is_active',
			label: 'Status',
			sortable: true,
			render: (t) => <ActiveStatusIndicator active={t.is_active} />,
			className: 'w-24',
		},
		{
			key: 'created_at',
			label: 'Aangemaakt',
			sortable: true,
			render: (t) => <DataTableDateTimeCell value={t.created_at} />,
			className: dataTableDateColumnClass('w-36'),
		},
	];
}
