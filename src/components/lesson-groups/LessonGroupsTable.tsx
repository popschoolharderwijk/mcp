import { LuPlus } from 'react-icons/lu';
import type { NavigateFunction } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { DataTable } from '@/components/ui/data-table';
import { NavPageShell } from '@/components/ui/nav-page-shell';
import type { ScheduledClassTableRow } from '@/lib/lesson-groups/lessonGroupsPageHelpers';
import { buildScheduledClassColumns, ScheduledClassRowActions } from '@/lib/lesson-groups/lessonGroupsTableColumns';

interface LessonGroupsTableProps {
	rows: ScheduledClassTableRow[];
	loading: boolean;
	search: string;
	onSearchChange: (value: string) => void;
	canEdit: boolean;
	navigate: NavigateFunction;
	onCloseRequest: (scheduledClass: ScheduledClassTableRow) => void;
}

export function LessonGroupsTable({
	rows,
	loading,
	search,
	onSearchChange,
	canEdit,
	navigate,
	onCloseRequest,
}: LessonGroupsTableProps) {
	const columns = buildScheduledClassColumns(navigate);

	return (
		<NavPageShell
			item="lessonGroups"
			actions={
				canEdit ? (
					<Button onClick={() => navigate('/lesson-groups/new')}>
						<LuPlus className="mr-2 h-4 w-4" />
						Nieuwe klas
					</Button>
				) : undefined
			}
		>
			<DataTable
				data={rows}
				columns={columns}
				searchQuery={search}
				onSearchChange={onSearchChange}
				searchFields={[
					(scheduledClass) => scheduledClass.display_name,
					(scheduledClass) => scheduledClass.lesson_type_name,
					(scheduledClass) => scheduledClass.lesson_form_name,
				]}
				loading={loading}
				getRowKey={(scheduledClass) => scheduledClass.id}
				emptyMessage="Geen klassen gevonden"
				initialSortColumn="display_name"
				initialSortDirection="asc"
				rowActions={{
					onEdit: canEdit ? (scheduledClass) => navigate(`/lesson-groups/${scheduledClass.id}`) : undefined,
					render: canEdit
						? (scheduledClass) => (
								<ScheduledClassRowActions scheduledClass={scheduledClass} onClose={onCloseRequest} />
							)
						: undefined,
					widthClassName: 'w-24',
				}}
			/>
		</NavPageShell>
	);
}

interface LessonGroupCloseDialogProps {
	scheduledClass: ScheduledClassTableRow | null;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => Promise<void>;
}

export function LessonGroupCloseDialog({ scheduledClass, onOpenChange, onConfirm }: LessonGroupCloseDialogProps) {
	if (!scheduledClass) return null;
	return (
		<ConfirmDeleteDialog
			open
			onOpenChange={onOpenChange}
			title="Klas sluiten"
			description={
				<>
					Weet je zeker dat je <strong>{scheduledClass.display_name}</strong> wilt sluiten? Toekomstige
					agenda-afspraken van deze klas verdwijnen.
				</>
			}
			onConfirm={onConfirm}
		/>
	);
}
