import type { DataTableColumn } from '@/components/ui/data-table';
import { NotesClampCell } from '@/components/ui/notes-clamp-cell';
import { formatDateTimeShort, formatDbDateLong } from '@/lib/date/date-format';
import type { SignupRequestsView } from '@/lib/signup-requests/signupRequestStatuses';
import type { SignupRequestRowBase } from '@/lib/signup-requests/signupRequestsPageHelpers';
import {
	SignupRequestLessonTypeCell,
	SignupRequestNameCell,
	SignupRequestStatusCell,
} from '@/lib/signup-requests/signupRequestsTableCellRenderers';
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

function buildTrialsViewLeadColumns(): DataTableColumn<SignupRequestRowBase>[] {
	return [
		{
			key: 'trial_scheduled_date',
			label: 'Proefles',
			sortable: true,
			className: 'w-44',
			render: (row) => {
				if (!row.trial_scheduled_date) return <span className="text-muted-foreground">—</span>;
				const time = row.trial_scheduled_time ? formatTime(row.trial_scheduled_time) : null;
				return (
					<span>
						{formatDbDateLong(row.trial_scheduled_date)}
						{time ? ` · ${time}` : ''}
					</span>
				);
			},
		},
		{
			key: 'trial_teacher_name',
			label: 'Docent',
			className: 'w-40',
			render: (row) => row.trial_teacher_name ?? <span className="text-muted-foreground">—</span>,
		},
	];
}

export function buildSignupRequestColumns(view: SignupRequestsView): DataTableColumn<SignupRequestRowBase>[] {
	if (view === 'trials') {
		return [...buildTrialsViewLeadColumns(), ...buildCommonColumns(view)];
	}
	return [buildAllViewLeadColumn(), ...buildCommonColumns(view)];
}
