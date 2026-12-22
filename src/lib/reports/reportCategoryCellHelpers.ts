import type { ReportRow } from '@/types/reports';

export function resolveReportCategorySortValue(row: ReportRow): string {
	if (row.source_type === 'project') return (row.project_name ?? '').toLowerCase();
	return (row.lesson_type_name ?? '').toLowerCase();
}

export function shouldRenderReportLessonCategory(row: ReportRow): boolean {
	return row.source_type !== 'project' && Boolean(row.lesson_type_name);
}
