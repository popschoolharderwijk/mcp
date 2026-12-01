import { LuPlus } from 'react-icons/lu';
import type { NavigateFunction } from 'react-router-dom';
import { TeacherFormDialog } from '@/components/teachers/TeacherFormDialog';
import { Button } from '@/components/ui/button';
import { buildTeacherDetailPath } from '@/lib/teachers/teacherDetailTabsHelpers';
import { buildTeacherFormDialogOpenChangeHandler } from '@/lib/teachers/teachersPageShellHelpers';
import type { TeacherWithLessonTypes } from '@/types/teachers';

interface TeachersPageDialogsProps {
	teacherFormDialog: { open: boolean; teacher: TeacherWithLessonTypes | null };
	setTeacherFormDialog: (value: { open: boolean; teacher: TeacherWithLessonTypes | null }) => void;
	loadTeachers: () => void;
	navigate: NavigateFunction;
}

export function TeachersPageDialogs({
	teacherFormDialog,
	setTeacherFormDialog,
	loadTeachers,
	navigate,
}: TeachersPageDialogsProps) {
	return (
		<TeacherFormDialog
			open={teacherFormDialog.open}
			onOpenChange={buildTeacherFormDialogOpenChangeHandler(teacherFormDialog.teacher, setTeacherFormDialog)}
			onSuccess={(teacherUserId) => {
				loadTeachers();
				if (teacherUserId) {
					navigate(buildTeacherDetailPath(teacherUserId));
				}
			}}
			teacher={teacherFormDialog.teacher ?? undefined}
		/>
	);
}

export function TeachersPageCreateButton({ onCreate }: { onCreate: () => void }) {
	return (
		<Button onClick={onCreate}>
			<LuPlus className="mr-2 h-4 w-4" />
			Docent toevoegen
		</Button>
	);
}
