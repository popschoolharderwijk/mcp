interface SidebarNavVisibilityInput {
	isAdmin: boolean;
	isSiteAdmin: boolean;
	isPrivileged: boolean;
	isTeacher: boolean;
	hasOwnedProjects: boolean;
	ownedProjectsLoading: boolean;
	hasActiveTrial: boolean;
	activeTrialLoading: boolean;
}

export interface SidebarNavVisibilityState {
	isStudent: boolean;
	isTeacher: boolean;
	showAdminNav: boolean;
	showTeachersNav: boolean;
	showStudentsNav: boolean;
	showReportsNav: boolean;
	showProjectsNav: boolean;
	showMyTrialNav: boolean;
}

export function computeSidebarNavVisibility(input: SidebarNavVisibilityInput): SidebarNavVisibilityState {
	const {
		isAdmin,
		isSiteAdmin,
		isPrivileged,
		isTeacher,
		hasOwnedProjects,
		ownedProjectsLoading,
		hasActiveTrial,
		activeTrialLoading,
	} = input;
	const isStudent = !isPrivileged && !isTeacher;
	const showAdminNav = isAdmin || isSiteAdmin;
	const showTeachersNav = isAdmin || isSiteAdmin;
	const showStudentsNav = isPrivileged;
	const showReportsNav = isPrivileged || isTeacher;
	const showProjectsNav =
		isAdmin || isSiteAdmin || ((isTeacher || isPrivileged) && !ownedProjectsLoading && hasOwnedProjects);
	const showMyTrialNav = isStudent && !activeTrialLoading && hasActiveTrial;

	return {
		isStudent,
		isTeacher,
		showAdminNav,
		showTeachersNav,
		showStudentsNav,
		showReportsNav,
		showProjectsNav,
		showMyTrialNav,
	};
}
