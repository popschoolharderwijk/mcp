import type { DashboardStatItem } from '@/lib/dashboard/dashboardStatsGridHelpers';
import { buildStudentDashboardStatItems, type StudentDashboardData } from '@/lib/dashboard/studentDashboardHelpers';

export async function fetchProfileFirstName(
	loadRow: () => Promise<{ first_name: string | null } | null>,
): Promise<string | null> {
	const data = await loadRow();
	if (!data?.first_name) return null;
	return data.first_name;
}

export function studentDashboardPanelModel(studentDashboard: StudentDashboardData | null): {
	items: DashboardStatItem[];
} {
	if (!studentDashboard) {
		return { items: [] };
	}
	return {
		items: buildStudentDashboardStatItems(studentDashboard.stats),
	};
}
