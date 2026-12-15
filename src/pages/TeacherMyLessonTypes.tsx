import { TeacherLessonTypesSection } from '@/components/teachers/TeacherLessonTypesSection';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { NAV_DESCRIPTIONS, NAV_LABELS } from '@/config/nav-items';
import { useAuth } from '@/hooks/useAuth';

export default function TeacherMyLessonTypes() {
	const { user, isTeacher, isLoading } = useAuth();

	if (isLoading) return <PageSkeleton variant="header-and-cards" />;
	if (!isTeacher || !user) {
		return (
			<div className="space-y-6">
				<PageHeader title={NAV_LABELS.myLessonTypes} />
				<p className="text-muted-foreground">Alleen beschikbaar voor docenten.</p>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<PageHeader title={NAV_LABELS.myLessonTypes} subtitle={NAV_DESCRIPTIONS.myLessonTypes} />
			<div className="max-w-3xl">
				<TeacherLessonTypesSection teacherUserId={user.id} canEdit />
			</div>
		</div>
	);
}
