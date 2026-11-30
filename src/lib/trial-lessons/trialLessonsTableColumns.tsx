import { TrialStatusIndicator } from '@/components/trial-lessons/TrialStatusIndicator';
import type { DataTableColumn } from '@/components/ui/data-table';
import { UserDisplay } from '@/components/ui/user-display';
import { formatDbDateLong } from '@/lib/date/date-format';
import { buildStudentDetailPath } from '@/lib/students/studentInfoTabsHelpers';
import { buildTeacherInfoPath } from '@/lib/teachers/teacherInfoTabsHelpers';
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
			render: (row) => (
				<UserDisplay profile={row.student} showEmail to={buildStudentDetailPath(row.student_user_id)} />
			),
		},
		{
			key: 'teacher',
			label: 'Docent',
			render: (row) => <UserDisplay profile={row.teacher} to={buildTeacherInfoPath(row.teacher_user_id)} />,
		},
		{
			key: 'lesson_type',
			label: 'Lessoort',
			render: (row) => <span className="text-sm">{row.lesson_type_name ?? '—'}</span>,
		},
		{
			key: 'notes',
			label: 'Opmerkingen',
			render: (row) =>
				row.notes ? (
					<span className="text-sm line-clamp-2 max-w-xs whitespace-pre-wrap">{row.notes}</span>
				) : (
					<span className="text-sm text-muted-foreground">—</span>
				),
		},
		{
			key: 'status',
			label: 'Status',
			render: (row) => <TrialStatusIndicator status={row.status} audience="staff" />,
		},
	];
}
