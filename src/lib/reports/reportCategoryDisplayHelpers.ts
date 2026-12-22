import { shouldRenderReportLessonCategory } from '@/lib/reports/reportCategoryCellHelpers';
import type { ReportRow } from '@/types/reports';

type ReportProjectCategoryDisplay = {
	kind: 'project';
	projectName: string;
};

type ReportLessonCategoryDisplay = {
	kind: 'lesson';
	lessonTypeName: string;
	lessonTypeIcon: string;
	lessonTypeColor: string;
};

export type ReportCategoryDisplay = ReportProjectCategoryDisplay | ReportLessonCategoryDisplay | { kind: 'none' };

export function resolveReportCategoryDisplay(row: ReportRow): ReportCategoryDisplay {
	if (row.source_type === 'project') {
		return { kind: 'project', projectName: row.project_name ?? '' };
	}
	if (!shouldRenderReportLessonCategory(row)) {
		return { kind: 'none' };
	}
	return {
		kind: 'lesson',
		lessonTypeName: row.lesson_type_name ?? '',
		lessonTypeIcon: row.lesson_type_icon ?? '',
		lessonTypeColor: row.lesson_type_color ?? '',
	};
}
