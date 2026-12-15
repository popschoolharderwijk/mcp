import { TeacherAvailabilitySection } from '@/components/teachers/TeacherAvailabilitySection';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { NAV_DESCRIPTIONS, NAV_LABELS } from '@/config/nav-items';
import { useAuth } from '@/hooks/useAuth';

export default function TeacherMyAvailability() {
	const { user, isTeacher, isLoading } = useAuth();

	if (isLoading) return <PageSkeleton variant="header-and-cards" />;
	if (!isTeacher || !user) {
		return (
			<div className="space-y-6">
				<PageHeader title={NAV_LABELS.myAvailability} />
				<p className="text-muted-foreground">Alleen beschikbaar voor docenten.</p>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<PageHeader title={NAV_LABELS.myAvailability} subtitle={NAV_DESCRIPTIONS.myAvailability} />
			<div className="max-w-3xl">
				<TeacherAvailabilitySection teacherUserId={user.id} canEdit />
			</div>
		</div>
	);
}
