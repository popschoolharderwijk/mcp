import { ActiveStatusIndicator } from '@/components/ui/active-status-indicator';
import type { DataTableColumn } from '@/components/ui/data-table';
import { LessonTypeBadge } from '@/components/ui/lesson-type-badge';
import type { LessonTypeListItem } from '@/lib/lesson-types/lessonTypesPageHelpers';

export function buildLessonTypesColumns(): DataTableColumn<LessonTypeListItem>[] {
	return [
		{
			key: 'name',
			label: 'Naam',
			sortable: true,
			sortValue: (lt) => lt.name.toLowerCase(),
			render: (lt) => (
				<div className="flex items-center gap-3">
					<LessonTypeBadge lessonType={lt} showName={false} />
					<div>
						<p className="font-medium">{lt.name}</p>
						{lt.description && <p className="text-xs text-muted-foreground">{lt.description}</p>}
					</div>
				</div>
			),
		},
		{
			key: 'lesson_forms_count',
			label: 'Lesvormen',
			sortable: true,
			sortValue: (lt) => lt.lesson_forms_count ?? 0,
			render: (lt) => <span className="text-muted-foreground">{lt.lesson_forms_count ?? 0} lesvormen</span>,
			className: 'text-muted-foreground',
		},
		{
			key: 'status',
			label: 'Status',
			sortable: true,
			sortValue: (lt) => (lt.is_active ? 1 : 0),
			render: (lt) => <ActiveStatusIndicator active={lt.is_active} />,
		},
	];
}
