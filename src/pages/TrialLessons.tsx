import { useState } from 'react';
import { LuPlus } from 'react-icons/lu';
import { Navigate, useNavigate } from 'react-router-dom';
import { ScheduleTrialLessonDialog } from '@/components/trial-lessons/ScheduleTrialLessonDialog';
import { TrialLessonDetailDialog } from '@/components/trial-lessons/TrialLessonDetailDialog';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/data-table';
import { NavPageShell } from '@/components/ui/nav-page-shell';
import { useAuth } from '@/hooks/useAuth';
import { useTrialLessonsPageController } from '@/hooks/useTrialLessonsPageController';
import {
	getTrialStatusLabel,
	TRIAL_LESSON_STATUS_FILTER_OPEN,
	trialLessonMatchesStatusFilter,
} from '@/lib/trial-lessons/statusLabels';
import { buildTrialLessonStatusQuickFilter } from '@/lib/trial-lessons/trialLessonsPageHelpers';

export default function TrialLessons() {
	const { isPrivileged, isLoading } = useAuth();
	const navigate = useNavigate();
	const [statusFilter, setStatusFilter] = useState<string | null>('open');
	const [searchQuery, setSearchQuery] = useState('');
	const controller = useTrialLessonsPageController({ isPrivileged, navigate });
	const visibleRows = controller.rows.filter((row) => trialLessonMatchesStatusFilter(row.status, statusFilter));

	if (isLoading) return null;
	if (!isPrivileged) return <Navigate to="/" replace />;

	return (
		<>
			<NavPageShell
				item="trialLessons"
				actions={
					<Button onClick={() => controller.setOpenSchedule(true)}>
						<LuPlus className="mr-2 h-4 w-4" />
						Proefles inplannen
					</Button>
				}
			>
				<DataTable
					columns={controller.columns}
					data={visibleRows}
					loading={controller.loading}
					searchQuery={searchQuery}
					onSearchChange={setSearchQuery}
					searchPlaceholder="Zoeken op leerling, docent, lessoort, status of opmerkingen..."
					searchFields={[
						(row) => row.student.first_name,
						(row) => row.student.last_name,
						(row) => row.student.email,
						(row) => row.teacher.first_name,
						(row) => row.teacher.last_name,
						(row) => row.lesson_type_name,
						(row) => getTrialStatusLabel(row.status, 'staff'),
						(row) => row.notes,
					]}
					getRowKey={(row) => row.id}
					emptyMessage={
						statusFilter === TRIAL_LESSON_STATUS_FILTER_OPEN
							? 'Geen open proeflessen.'
							: 'Geen proeflessen gevonden.'
					}
					initialSortColumn="scheduled_date"
					initialSortDirection="desc"
					quickFilter={[buildTrialLessonStatusQuickFilter(statusFilter, setStatusFilter)]}
					rowActions={{ onEdit: (row) => controller.setSelected(row) }}
				/>
			</NavPageShell>
			<TrialLessonDetailDialog
				row={controller.selected}
				onOpenChange={(open) => {
					if (!open) controller.setSelected(null);
				}}
				onSetStatus={controller.setStatus}
				onConvert={controller.convert}
			/>
			<ScheduleTrialLessonDialog
				open={controller.openSchedule}
				onOpenChange={controller.setOpenSchedule}
				onScheduled={controller.load}
			/>
		</>
	);
}
