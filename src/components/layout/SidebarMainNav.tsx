import { SidebarNavBranch } from '@/components/layout/SidebarNavBranch';
import { buildSidebarMainNavItems } from '@/components/layout/sidebarMainNavHelpers';
import type { SidebarNavVisibilityState } from '@/hooks/sidebarNavVisibilityHelpers';

interface SidebarMainNavProps {
	collapsed: boolean;
	visibility: SidebarNavVisibilityState;
}

export function SidebarMainNav({ collapsed, visibility }: SidebarMainNavProps) {
	const items = buildSidebarMainNavItems(visibility);

	return (
		<>
			{items.map((item) => (
				<SidebarNavBranch key={item.key} item={item} collapsed={collapsed} />
			))}
		</>
	);
}
