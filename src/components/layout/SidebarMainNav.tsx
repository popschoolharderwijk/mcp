import { SidebarNavBranch } from '@/components/layout/SidebarNavBranch';
import { buildSidebarMainNavItems } from '@/components/layout/sidebarMainNavHelpers';

interface SidebarMainNavProps {
	collapsed: boolean;
	isTeacher: boolean;
	showMyTrialNav: boolean;
	showTeachersNav: boolean;
	showStudentsNav: boolean;
	showReportsNav: boolean;
	showProjectsNav: boolean;
	showAdminNav: boolean;
}

export function SidebarMainNav({
	collapsed,
	isTeacher,
	showMyTrialNav,
	showTeachersNav,
	showStudentsNav,
	showReportsNav,
	showProjectsNav,
	showAdminNav,
}: SidebarMainNavProps) {
	const items = buildSidebarMainNavItems({
		collapsed,
		isTeacher,
		showMyTrialNav,
		showTeachersNav,
		showStudentsNav,
		showReportsNav,
		showProjectsNav,
		showAdminNav,
	});

	return (
		<>
			{items.map((item) => (
				<SidebarNavBranch key={item.key} item={item} collapsed={collapsed} />
			))}
		</>
	);
}
