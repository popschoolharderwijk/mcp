import { formatDateShort, formatDateTimeShort, formatDbDateToUi } from '@/lib/date/date-format';
import { cn } from '@/lib/utils';

/** Column `className` for muted date columns under `table-fixed`. */
export function dataTableDateColumnClass(widthClass?: string): string {
	return cn('text-muted-foreground', widthClass);
}

/** Muted date/time cell for DataTable. Empty → em dash. */
export function DataTableDateCell({ value }: { value: string | null | undefined }) {
	return <span className="text-muted-foreground">{value?.trim() ? value : '—'}</span>;
}

/** DB date (`yyyy-MM-dd`) as muted `dd-MM-yyyy` cell. */
export function DataTableDbDateCell({ value }: { value: string | null | undefined }) {
	return <DataTableDateCell value={value?.trim() ? formatDbDateToUi(value) : null} />;
}

function parseDateTimeValue(value: string | Date): Date {
	return typeof value === 'string' ? new Date(value) : value;
}

/** Timestamp as muted short date-time cell. */
export function DataTableDateTimeCell({ value }: { value: string | Date | null | undefined }) {
	if (value == null || value === '') return <DataTableDateCell value={null} />;
	const date = parseDateTimeValue(value);
	return <DataTableDateCell value={formatDateTimeShort(date)} />;
}

/**
 * Timestamp shown as date only; full date + time via native title (works inside clickable rows).
 * Sort callers still use the underlying timestamp (e.g. server `created_at`).
 */
export function DataTableDateTimeDateCell({ value }: { value: string | Date | null | undefined }) {
	if (value == null || value === '') return <DataTableDateCell value={null} />;
	const date = parseDateTimeValue(value);
	if (Number.isNaN(date.getTime())) return <DataTableDateCell value={null} />;
	const dateLabel = formatDateShort(date);
	const fullLabel = formatDateTimeShort(date);
	return (
		<time dateTime={date.toISOString()} title={fullLabel} className="text-muted-foreground">
			{dateLabel}
		</time>
	);
}
