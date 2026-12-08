/** Lesson type name cell for DataTable. Text only (no icon). Empty → em dash. */
export function DataTableLessonTypeCell({ name }: { name: string | null | undefined }) {
	return <span>{name?.trim() ? name : '—'}</span>;
}
