import { DashboardListCardSkeleton } from '@/components/dashboard/DashboardListCardSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusIndicator, type StatusTone } from '@/components/ui/status-indicator';
import { UserDisplay } from '@/components/ui/user-display';
import { NAV_ICONS, NAV_LABELS } from '@/config/nav-items';
import type { DashboardStudent } from '@/hooks/useDashboardData';
import { formatDateTimeShort } from '@/lib/date/date-format';

const StudentsIcon = NAV_ICONS.students;

interface RecentStudentsProps {
	students: DashboardStudent[];
	isLoading?: boolean;
	title?: string;
}

const RECENT_STUDENT_STATUS: Record<string, { label: string; tone: StatusTone }> = {
	active: { label: 'Actief', tone: 'success' },
	trial: { label: 'Proefles', tone: 'info' },
	inactive: { label: 'Inactief', tone: 'muted' },
};

function RecentStudentStatusIndicator({ status }: { status: string }) {
	const meta = RECENT_STUDENT_STATUS[status];
	if (!meta) return null;
	return <StatusIndicator tone={meta.tone} label={meta.label} />;
}

export function RecentStudents({
	students,
	isLoading = false,
	title = `Recente ${NAV_LABELS.students.toLowerCase()}`,
}: RecentStudentsProps) {
	if (isLoading) {
		return (
			<DashboardListCardSkeleton
				icon={<StudentsIcon className="h-5 w-5 text-primary" />}
				titleWidthClass="w-32"
				itemKeyPrefix="student-skeleton"
			/>
		);
	}

	return (
		<Card>
			<CardHeader className="pb-2">
				<div className="flex items-center gap-2">
					<StudentsIcon className="h-5 w-5 text-primary" />
					<CardTitle className="text-base font-semibold">{title}</CardTitle>
				</div>
			</CardHeader>
			<CardContent>
				{students.length === 0 ? (
					<p className="text-sm text-muted-foreground">Geen {NAV_LABELS.students.toLowerCase()} gevonden.</p>
				) : (
					<div className="space-y-1">
						{students.map((student) => (
							<div
								key={student.user_id}
								className="flex items-center justify-between rounded-lg p-2 hover:bg-accent transition-colors"
							>
								<UserDisplay
									kind="student"
									profile={{
										user_id: student.user_id,
										first_name: student.display_name,
										last_name: null,
										email: student.email,
										avatar_url: student.avatar_url,
									}}
									showEmail
									className="min-w-0 flex-1"
								/>
								<div className="flex items-center gap-2 shrink-0">
									<RecentStudentStatusIndicator status={student.status} />
									<span className="text-xs text-muted-foreground hidden sm:inline">
										{student.created_at ? formatDateTimeShort(new Date(student.created_at)) : ''}
									</span>
								</div>
							</div>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
