import { TrialStatusIndicator } from '@/components/trial-lessons/TrialStatusIndicator';
import type { DataTableColumn } from '@/components/ui/data-table';
import { NotesClampCell } from '@/components/ui/notes-clamp-cell';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { formatDbDateLong } from '@/lib/date/date-format';
import { formatTime } from '@/lib/time/time-format';
import type { EnrichedTrialLessonStaff } from '@/lib/trial-lessons/enrichTrialLessons';

type TrialLessonRow = EnrichedTrialLessonStaff;

export function buildTrialLessonsColumns(): DataTableColumn<TrialLessonRow>[] {
	return [
		{
			key: 'scheduled_date',
			label: 'Datum',
			render: (row) => (
				<div>
					<div className="text-sm">{formatDbDateLong(row.scheduled_date)}</div>
					<div className="text-xs text-muted-foreground">
						{formatTime(row.scheduled_start_time)} · {row.duration_minutes} min
					</div>
				</div>
			),
		},
		{
			key: 'student',
			label: 'Leerling',
			render: (row) => <UserDisplayStatic profile={row.student} showEmail />,
		},
		{
			key: 'teacher',
			label: 'Docent',
			render: (row) => <UserDisplayStatic profile={row.teacher} showEmail />,
		},
		{
			key: 'lesson_type',
			label: 'Lessoort',
			render: (row) => <span className="text-sm">{row.lesson_type_name ?? '—'}</span>,
		},
		{
			key: 'notes',
			label: 'Opmerkingen',
			render: (row) => <NotesClampCell notes={row.notes} />,
		},
		{
			key: 'status',
			label: 'Status',
			render: (row) => <TrialStatusIndicator status={row.status} audience="staff" />,
		},
	];
}
