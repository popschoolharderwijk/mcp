import type { DataTableColumn } from '@/components/ui/data-table';
import {
	DataTableDateCell,
	DataTableDateTimeCell,
	dataTableDateColumnClass,
} from '@/components/ui/data-table-date-cell';
import { NotesClampCell } from '@/components/ui/notes-clamp-cell';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { formatDbDateToUi, formatDbDateWeekdayShort } from '@/lib/date/date-format';
import type { SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import {
	SignupRequestLessonTypeCell,
	SignupRequestNameCell,
	SignupRequestStatusCell,
} from '@/lib/signup-requests/signupRequestsTableCellRenderers';
import { formatSignupTrialDateTimeLabel } from '@/lib/signup-requests/signupRequestsTableFormatters';
import { formatTime } from '@/lib/time/time-format';

function buildCommonColumns(view: SignupRequestsView): DataTableColumn<SignupRequestRowBase>[] {
	return [
		{
			key: 'name',
			label: 'Aanmelder',
			sortable: false,
			render: (row) => <SignupRequestNameCell row={row} />,
		},
		{
			key: 'type',
			label: 'Lestype',
			sortable: false,
			className: 'w-40',
			render: (row) => <SignupRequestLessonTypeCell row={row} />,
		},
		{
			key: 'notes',
			label: 'Opmerkingen',
			sortable: false,
			render: (row) => <NotesClampCell notes={row.notes} />,
		},
		{
			key: 'status',
			label: 'Status',
			sortable: false,
			render: (row) => (
				<SignupRequestStatusCell
					row={row}
					formatDate={formatDbDateWeekdayShort}
					showTrialScheduleLine={view === 'all'}
				/>
			),
		},
	];
}

function buildAllViewLeadColumn(): DataTableColumn<SignupRequestRowBase> {
	return {
		key: 'created_at',
		label: 'Ontvangen',
		sortable: true,
		className: dataTableDateColumnClass('w-36'),
		render: (row) => <DataTableDateTimeCell value={row.created_at} />,
	};
}

function buildTrialsViewLeadColumns(showTrialTeacher: boolean): DataTableColumn<SignupRequestRowBase>[] {
	const columns: DataTableColumn<SignupRequestRowBase>[] = [
		{
			key: 'trial_scheduled_date',
			label: 'Proefles',
			sortable: true,
			className: dataTableDateColumnClass('w-44'),
			render: (row) => (
				<DataTableDateCell
					value={
						row.trial_scheduled_date
							? formatSignupTrialDateTimeLabel(
									row.trial_scheduled_date,
									row.trial_scheduled_time,
									formatDbDateToUi,
									formatTime,
								)
							: null
					}
				/>
			),
		},
	];
	if (!showTrialTeacher) return columns;
	columns.push({
		key: 'trial_teacher',
		label: 'Docent',
		sortable: false,
		className: 'w-[16%] min-w-48',
		render: (row) =>
			row.trial_teacher ? (
				<UserDisplayStatic profile={row.trial_teacher} />
			) : (
				<span className="text-muted-foreground">—</span>
			),
	});
	return columns;
}

export function buildSignupRequestColumns(
	view: SignupRequestsView,
	options: { showTrialTeacher?: boolean } = {},
): DataTableColumn<SignupRequestRowBase>[] {
	const showTrialTeacher = options.showTrialTeacher ?? true;
	if (view === 'trials') {
		return [...buildTrialsViewLeadColumns(showTrialTeacher), ...buildCommonColumns(view)];
	}
	return [buildAllViewLeadColumn(), ...buildCommonColumns(view)];
}
