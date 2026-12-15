import type { DataTableColumn } from '@/components/ui/data-table';
import {
	DataTableDateCell,
	DataTableDateTimeCell,
	DataTableDbDateCell,
	dataTableDateColumnClass,
} from '@/components/ui/data-table-date-cell';
import { LessonTypeBadgeList } from '@/components/ui/lesson-type-badge-list';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { NAV_DESCRIPTIONS } from '@/config/nav-items';
import { formatDbDateToUi } from '@/lib/date/date-format';
import { DAY_NAMES } from '@/lib/date/day-index';
import { frequencyLabels } from '@/lib/frequencies';
import { formatTime } from '@/lib/time/time-format';
import type { AgreementTableRow } from '@/types/lesson-agreements';

const AGREEMENT_SORT_COLUMNS = new Set([
	'student',
	'teacher',
	'lesson',
	'duration_minutes',
	'start_date',
	'end_date',
	'created_at',
]);

export function mapAgreementSortColumn(sortColumn: string | null): string {
	if (!sortColumn || !AGREEMENT_SORT_COLUMNS.has(sortColumn)) return 'created_at';
	return sortColumn;
}

type AgreementPersonColumnKey = 'student' | 'teacher';

export const AGREEMENT_COLUMNS: DataTableColumn<AgreementTableRow>[] = [
	{
		key: 'student',
		label: 'Leerling',
		sortable: true,
		render: (row) => <UserDisplayStatic profile={row.student} showEmail />,
	},
	{
		key: 'teacher',
		label: 'Docent',
		sortable: true,
		className: 'w-[14%] min-w-40',
		render: (row) => <UserDisplayStatic profile={row.teacher} />,
	},
	{
		key: 'lesson_type',
		label: 'Lestype',
		className: 'w-[14%]',
		render: (row) => <LessonTypeBadgeList lessonTypes={[{ id: row.lesson_type.id, name: row.lesson_type.name }]} />,
	},
	{
		key: 'lesson',
		label: 'Les',
		sortable: true,
		className: 'w-[11%]',
		render: (row) => (
			<div>
				<div className="flex items-center gap-1">
					<span>{DAY_NAMES[row.day_of_week]?.slice(0, 2)}</span>
					<span className="text-muted-foreground">{formatTime(row.start_time)}</span>
					{row.duo_pair_id && (
						<span
							className="rounded bg-primary/10 px-1 py-0.5 text-xs font-medium text-primary"
							title="Duo-overeenkomst"
						>
							Duo
						</span>
					)}
				</div>
				<p className="text-xs text-muted-foreground">{frequencyLabels[row.frequency]}</p>
			</div>
		),
	},
	{
		key: 'duration_minutes',
		label: 'Duur',
		sortable: true,
		sortValue: (row) => row.duration_minutes,
		className: 'w-[7%]',
		render: (row) => `${row.duration_minutes} min`,
	},
	{
		key: 'start_date',
		label: 'Startdatum',
		sortable: true,
		className: dataTableDateColumnClass('w-[10%]'),
		render: (row) => <DataTableDbDateCell value={row.start_date} />,
	},
	{
		key: 'end_date',
		label: 'Einddatum',
		sortable: true,
		className: dataTableDateColumnClass('w-[10%]'),
		render: (row) => (
			<div className="flex items-center gap-1.5">
				{!row.is_active && (
					<span className="h-2 w-2 shrink-0 rounded-full bg-muted-foreground/50" title="Inactief" />
				)}
				<DataTableDateCell value={row.end_date ? formatDbDateToUi(row.end_date) : '∞'} />
			</div>
		),
	},
	{
		key: 'created_at',
		label: 'Aangemaakt',
		sortable: true,
		className: dataTableDateColumnClass('w-[12%]'),
		render: (row) => <DataTableDateTimeCell value={row.created_at} />,
	},
];

/**
 * The leading person column has no width class, so under `table-fixed` it absorbs all width
 * not claimed by the percentage columns and the DataTable actions column.
 */
export function buildAgreementColumns(
	omitPersonColumns: readonly AgreementPersonColumnKey[] = [],
): DataTableColumn<AgreementTableRow>[] {
	if (omitPersonColumns.length === 0) return AGREEMENT_COLUMNS;
	const omit = new Set<string>(omitPersonColumns);
	return AGREEMENT_COLUMNS.filter((column) => !omit.has(column.key)).map((column, index) =>
		index === 0 ? { ...column, className: undefined } : column,
	);
}

export function resolveOmittedAgreementPersonColumns(params: {
	studentUserId?: string;
	teacherUserId?: string;
}): AgreementPersonColumnKey[] {
	const omit: AgreementPersonColumnKey[] = [];
	if (params.studentUserId) omit.push('student');
	if (params.teacherUserId) omit.push('teacher');
	return omit;
}

/** Main /agreements list: hide the viewer's own person column; staff keeps both. */
export function resolveAgreementsPageOmittedPersonColumns(input: {
	isPrivileged: boolean;
	isTeacher: boolean;
	userId: string | undefined;
	teacherUserId: string | null;
}): AgreementPersonColumnKey[] {
	if (input.isPrivileged) return [];
	if (input.isTeacher) {
		return resolveOmittedAgreementPersonColumns({
			teacherUserId: input.teacherUserId ?? input.userId,
		});
	}
	return resolveOmittedAgreementPersonColumns({ studentUserId: input.userId });
}

export function resolveAgreementsPageDescription(input: { isPrivileged: boolean; isTeacher: boolean }): string {
	if (input.isPrivileged) return NAV_DESCRIPTIONS.agreements;
	if (input.isTeacher) return 'Overeenkomsten tussen leerlingen en jou';
	return 'Overeenkomsten tussen jou en docenten';
}
