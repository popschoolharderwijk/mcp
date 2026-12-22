import { LuX } from 'react-icons/lu';
import type { NavigateFunction } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import type { DataTableColumn } from '@/components/ui/data-table';
import { LessonTypeBadgeList } from '@/components/ui/lesson-type-badge-list';
import { StatusIndicator, type StatusTone } from '@/components/ui/status-indicator';
import { UserDisplayStatic } from '@/components/ui/user-display';
import { DAY_NAMES } from '@/lib/date/day-index';
import { frequencyLabels } from '@/lib/frequencies';
import { formatClassParticipantLabel, type ScheduledClassTableRow } from '@/lib/lesson-groups/lessonGroupsPageHelpers';
import { formatTime } from '@/lib/time/time-format';
import { type ClassStatus, classCapacityLabel } from '@/types/lesson-agreements';

function classStatusLabel(status: ClassStatus): string {
	if (status === 'forming') return 'In vorming';
	if (status === 'active') return 'Actief';
	if (status === 'underfilled') return 'Onderbezet';
	return 'Gesloten';
}

function classStatusTone(status: ClassStatus): StatusTone {
	if (status === 'active') return 'success';
	if (status === 'forming') return 'info';
	if (status === 'underfilled') return 'warning';
	return 'muted';
}

export function buildScheduledClassColumns(navigate: NavigateFunction): DataTableColumn<ScheduledClassTableRow>[] {
	return [
		{
			key: 'display_name',
			label: 'Klas',
			sortable: true,
			sortValue: (scheduledClass) => scheduledClass.display_name.toLowerCase(),
			render: (scheduledClass) => <span className="font-medium">{scheduledClass.display_name}</span>,
		},
		{
			key: 'lesson_type',
			label: 'Lestype',
			sortable: true,
			sortValue: (scheduledClass) => scheduledClass.lesson_type_name.toLowerCase(),
			render: (scheduledClass) => (
				<LessonTypeBadgeList
					lessonTypes={
						scheduledClass.lesson_type_name && scheduledClass.lesson_type_name !== '—'
							? [{ id: scheduledClass.lesson_type_id, name: scheduledClass.lesson_type_name }]
							: []
					}
				/>
			),
		},
		{
			key: 'capacity',
			label: 'Vorm',
			sortable: true,
			sortValue: (scheduledClass) => scheduledClass.max_participants,
			render: (scheduledClass) => (
				<span className="text-muted-foreground">{classCapacityLabel(scheduledClass.max_participants)}</span>
			),
		},
		{
			key: 'teacher',
			label: 'Docent',
			render: (scheduledClass) => (
				<UserDisplayStatic
					profile={{
						first_name: scheduledClass.teacher_first_name,
						last_name: scheduledClass.teacher_last_name,
						email: scheduledClass.teacher_email,
						avatar_url: scheduledClass.teacher_avatar_url,
					}}
				/>
			),
		},
		{
			key: 'schedule',
			label: 'Schema',
			render: (scheduledClass) => (
				<span className="text-muted-foreground">
					{DAY_NAMES[scheduledClass.day_of_week]} {formatTime(scheduledClass.start_time)} ·{' '}
					{frequencyLabels[scheduledClass.frequency]}
				</span>
			),
		},
		{
			key: 'members',
			label: 'Deelnemers',
			sortable: true,
			sortValue: (scheduledClass) => scheduledClass.members.length,
			render: (scheduledClass) => {
				const occupancy = `${scheduledClass.members.length}/${scheduledClass.max_participants}`;
				if (!scheduledClass.members.length) {
					return <span className="text-muted-foreground">{occupancy}</span>;
				}
				return (
					<div className="flex flex-col gap-1">
						<span className="text-xs text-muted-foreground">{occupancy}</span>
						<div className="flex flex-wrap gap-1">
							{scheduledClass.members.map((member) => {
								const label = formatClassParticipantLabel(member);
								return (
									<button
										key={member.user_id}
										type="button"
										onClick={(event) => {
											event.stopPropagation();
											navigate(`/students?search=${encodeURIComponent(label)}`);
										}}
										className="rounded-md bg-muted px-2 py-0.5 text-xs hover:bg-accent hover:underline"
										title="Bekijk leerling"
									>
										{label}
									</button>
								);
							})}
						</div>
					</div>
				);
			},
		},
		{
			key: 'status',
			label: 'Status',
			sortable: true,
			sortValue: (scheduledClass) => scheduledClass.class_status,
			render: (scheduledClass) => (
				<StatusIndicator
					tone={classStatusTone(scheduledClass.class_status)}
					label={classStatusLabel(scheduledClass.class_status)}
				/>
			),
		},
	];
}

interface ScheduledClassRowActionsProps {
	scheduledClass: ScheduledClassTableRow;
	onClose: (scheduledClass: ScheduledClassTableRow) => void;
}

export function ScheduledClassRowActions({ scheduledClass, onClose }: ScheduledClassRowActionsProps) {
	if (scheduledClass.class_status === 'closed') return null;
	return (
		<div className="flex items-center gap-1">
			<Button
				type="button"
				size="icon"
				variant="ghost"
				className="h-8 w-8 text-destructive-on-surface hover:bg-destructive-muted hover:text-destructive-on-surface"
				onClick={(event) => {
					event.stopPropagation();
					onClose(scheduledClass);
				}}
				title="Klas sluiten"
			>
				<LuX className="h-4 w-4" />
			</Button>
		</div>
	);
}
