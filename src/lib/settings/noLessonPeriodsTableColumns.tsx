import type { DataTableColumn } from '@/components/ui/data-table';
import { DataTableDbDateCell, dataTableDateColumnClass } from '@/components/ui/data-table-date-cell';
import { countWholeWeeksInRange } from '@/lib/billing/lessonWeeksCheckHelpers';
import type { NoLessonPeriodListItem } from '@/lib/settings/noLessonPeriodsManagerControllerHelpers';

export function buildNoLessonPeriodsColumns(): DataTableColumn<NoLessonPeriodListItem>[] {
	return [
		{
			key: 'name',
			label: 'Naam',
			sortValue: (period) => period.name,
			render: (period) => <span className="font-medium">{period.name}</span>,
		},
		{
			key: 'start_date',
			label: 'Start',
			sortValue: (period) => period.start_date,
			className: dataTableDateColumnClass(),
			render: (period) => <DataTableDbDateCell value={period.start_date} />,
		},
		{
			key: 'end_date',
			label: 'Einde',
			sortValue: (period) => period.end_date,
			className: dataTableDateColumnClass(),
			render: (period) => <DataTableDbDateCell value={period.end_date} />,
		},
		{
			key: 'weeks',
			label: 'Weken',
			sortValue: (period) => countWholeWeeksInRange(period.start_date, period.end_date),
			className: 'w-20 tabular-nums',
			render: (period) => (
				<span className="text-muted-foreground">
					{countWholeWeeksInRange(period.start_date, period.end_date)}
				</span>
			),
		},
		{
			key: 'description',
			label: 'Beschrijving',
			sortable: false,
			render: (period) =>
				period.description ? (
					<span className="text-muted-foreground">{period.description}</span>
				) : (
					<span className="text-muted-foreground">—</span>
				),
		},
	];
}
