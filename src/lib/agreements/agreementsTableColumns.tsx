import type { DataTableColumn } from '@/components/ui/data-table';
import {
	DataTableDateCell,
	DataTableDateTimeDateCell,
	DataTableDbDateCell,
	dataTableDateColumnClass,
} from '@/components/ui/data-table-date-cell';
import { LessonTypeBadgeList } from '@/components/ui/lesson-type-badge-list';
import { StatusIndicator } from '@/components/ui/status-indicator';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { NAV_DESCRIPTIONS } from '@/config/nav-items';
import { formatDbDateToUi } from '@/lib/date/date-format';
import { DAY_NAMES } from '@/lib/date/day-index';
import { frequencyLabels } from '@/lib/frequencies';
import { resolveSubscriptionStatusIndicator } from '@/lib/subscriptions/subscriptionCardHelpers';
import { formatTime } from '@/lib/time/time-format';
import type { AgreementTableRow } from '@/types/lesson-agreements';

const AGREEMENT_SORT_COLUMNS = new Set(['student', 'teacher', 'lesson', 'start_date', 'end_date', 'created_at']);

export function mapAgreementSortColumn(sortColumn: string | null): string {
	if (!sortColumn || !AGREEMENT_SORT_COLUMNS.has(sortColumn)) return 'created_at';
	return sortColumn;
}

type AgreementPersonColumnKey = 'student' | 'teacher';

function renderSubscriptionStatus(status: string | null | undefined) {
	const indicator = resolveSubscriptionStatusIndicator(status);
	if (!indicator) return <StatusIndicator tone="warning" label="Nog niet geregeld" />;
	return <StatusIndicator tone={indicator.tone} label={indicator.label} />;
}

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
		className: 'w-[10%]',
		render: (row) => <LessonTypeBadgeList lessonTypes={[{ id: row.lesson_type.id, name: row.lesson_type.name }]} />,
	},
	{
		key: 'lesson',
		label: 'Les',
		sortable: true,
		className: 'w-[14%]',
		render: (row) => (
			<div>
				<div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
					<span>{DAY_NAMES[row.day_of_week]?.slice(0, 2)}</span>
					<span className="text-muted-foreground">{formatTime(row.start_time)}</span>
					<span className="text-muted-foreground">·</span>
					<span className="text-muted-foreground">{row.duration_minutes} min</span>
					{(row.max_participants ?? 1) > 1 && (
						<span
							className="rounded bg-primary/10 px-1 py-0.5 text-xs font-medium text-primary"
							title="Klasgrootte"
						>
							{(row.max_participants ?? 1) === 2 ? 'Duo' : 'Groep'}
						</span>
					)}
				</div>
				<p className="text-xs text-muted-foreground">{frequencyLabels[row.frequency]}</p>
			</div>
		),
	},
	{
		key: 'start_date',
		label: 'Start',
		sortable: true,
		className: dataTableDateColumnClass('w-[10%]'),
		render: (row) => <DataTableDbDateCell value={row.start_date} />,
	},
	{
		key: 'end_date',
		label: 'Eind',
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
		key: 'subscription_status',
		label: 'Betaling',
		className: 'w-[14%]',
		render: (row) => renderSubscriptionStatus(row.subscription_status),
	},
	{
		key: 'created_at',
		label: 'Aangemaakt',
		sortable: true,
		className: dataTableDateColumnClass('w-[10%]'),
		render: (row) => <DataTableDateTimeDateCell value={row.created_at} />,
	},
];

/**
 * The leading person column has no width class, so under `table-fixed` it absorbs all width
 * not claimed by the percentage columns and the DataTable actions column.
 */
export function buildAgreementColumns(
	omitColumns: readonly AgreementPersonColumnKey[] = [],
): DataTableColumn<AgreementTableRow>[] {
	if (omitColumns.length === 0) return AGREEMENT_COLUMNS;
	const omit = new Set<string>(omitColumns);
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
