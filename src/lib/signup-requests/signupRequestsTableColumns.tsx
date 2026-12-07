import type { DataTableColumn } from '@/components/ui/data-table';
import { NotesClampCell } from '@/components/ui/notes-clamp-cell';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { formatDateTimeShort, formatDbDateLong } from '@/lib/date/date-format';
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
			render: (row) => <SignupRequestNameCell row={row} />,
		},
		{
			key: 'type',
			label: 'Lessoort',
			render: (row) => <SignupRequestLessonTypeCell row={row} />,
		},
		{
			key: 'notes',
			label: 'Opmerkingen',
			render: (row) => <NotesClampCell notes={row.notes} />,
		},
		{
			key: 'status',
			label: 'Status',
			render: (row) => (
				<SignupRequestStatusCell
					row={row}
					formatDate={formatDbDateLong}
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
		className: 'text-muted-foreground w-36',
		render: (row) => <span className="text-muted-foreground">{formatDateTimeShort(new Date(row.created_at))}</span>,
	};
}

function buildTrialsViewLeadColumns(showTrialTeacher: boolean): DataTableColumn<SignupRequestRowBase>[] {
	const columns: DataTableColumn<SignupRequestRowBase>[] = [
		{
			key: 'trial_scheduled_date',
			label: 'Proefles',
			sortable: true,
			className: 'w-44',
			render: (row) => {
				if (!row.trial_scheduled_date) return <span className="text-muted-foreground">—</span>;
				return (
					<span>
						{formatSignupTrialDateTimeLabel(
							row.trial_scheduled_date,
							row.trial_scheduled_time,
							formatDbDateLong,
							formatTime,
						)}
					</span>
				);
			},
		},
	];
	if (!showTrialTeacher) return columns;
	columns.push({
		key: 'trial_teacher',
		label: 'Docent',
		className: 'w-40',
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
