import { computeSidebarNavVisibility } from '@/hooks/sidebarNavVisibilityHelpers';
import { useAuth } from '@/hooks/useAuth';
import { useHasActiveTrial } from '@/hooks/useHasActiveTrial';
import { useHasOwnedProjects } from '@/hooks/useHasOwnedProjects';

export function useSidebarNavVisibility() {
	const { isAdmin, isSiteAdmin, isPrivileged, isTeacher } = useAuth();
	const { hasOwnedProjects, isLoading: ownedProjectsLoading } = useHasOwnedProjects();
	const { hasActiveTrial, isLoading: activeTrialLoading } = useHasActiveTrial();

	return computeSidebarNavVisibility({
		isAdmin,
		isSiteAdmin,
		isPrivileged,
		isTeacher,
		hasOwnedProjects,
		ownedProjectsLoading,
		hasActiveTrial,
		activeTrialLoading,
	});
}
