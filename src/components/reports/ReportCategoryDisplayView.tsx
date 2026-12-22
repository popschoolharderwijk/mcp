import { LuFolderOpen } from 'react-icons/lu';
import { Badge } from '@/components/ui/badge';
import type { ReportCategoryDisplay } from '@/lib/reports/reportCategoryDisplayHelpers';

function ReportProjectCategoryBadge({ projectName }: { projectName: string }) {
	return (
		<Badge variant="outline" className="gap-1">
			<LuFolderOpen className="h-3 w-3" />
			{projectName}
		</Badge>
	);
}

function ReportLessonCategoryBadge({ display }: { display: Extract<ReportCategoryDisplay, { kind: 'lesson' }> }) {
	const lessonTypeName = display.lessonTypeName?.trim();
	return <span className="min-w-0 truncate font-medium">{lessonTypeName || '—'}</span>;
}

export function ReportCategoryDisplayView({ display }: { display: ReportCategoryDisplay }) {
	if (display.kind === 'none') return null;
	if (display.kind === 'project') {
		return <ReportProjectCategoryBadge projectName={display.projectName} />;
	}
	return <ReportLessonCategoryBadge display={display} />;
}
