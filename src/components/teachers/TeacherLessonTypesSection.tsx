import { TeacherLessonTypesSectionBody } from '@/components/teachers/TeacherLessonTypesSectionParts';
import { SectionSkeleton } from '@/components/ui/page-skeleton';
import { useTeacherLessonTypes } from '@/hooks/useTeacherLessonTypes';

interface TeacherLessonTypesSectionProps {
	teacherUserId: string;
	canEdit: boolean;
	onMutated?: () => void;
}

export function TeacherLessonTypesSection({ teacherUserId, canEdit, onMutated }: TeacherLessonTypesSectionProps) {
	const {
		lessonTypes,
		loading,
		saving,
		addPopoverOpen,
		setAddPopoverOpen,
		availableLessonTypes,
		handleAddLessonType,
		handleRemoveLessonType,
	} = useTeacherLessonTypes(teacherUserId, canEdit);

	if (loading) {
		return <SectionSkeleton />;
	}

	return (
		<TeacherLessonTypesSectionBody
			lessonTypes={lessonTypes}
			canEdit={canEdit}
			saving={saving}
			addPopoverOpen={addPopoverOpen}
			availableLessonTypes={availableLessonTypes}
			onAddPopoverOpenChange={setAddPopoverOpen}
			onAddLessonType={async (lessonTypeId) => {
				const ok = await handleAddLessonType(lessonTypeId);
				if (ok) onMutated?.();
			}}
			onRemoveLessonType={async (lessonTypeId) => {
				const ok = await handleRemoveLessonType(lessonTypeId);
				if (ok) onMutated?.();
			}}
		/>
	);
}
