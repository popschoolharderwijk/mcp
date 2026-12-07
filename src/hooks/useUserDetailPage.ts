import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useBreadcrumb } from '@/contexts/BreadcrumbContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { getDisplayName } from '@/lib/display-name';
import {
	isOwnProfileBasePath,
	type PersonDetailTabId,
	resolvePersonDetailTabRoute,
} from '@/lib/profile/personDetailTabsHelpers';
import { loadUserDetail } from '@/lib/users/userDetailLoadHelpers';
import {
	applyUserDetailLoadOutcome,
	resolveUserDetailRouteState,
	type UserDetailUser,
} from '@/lib/users/userDetailPageHelpers';
import { runUserDelete } from '@/lib/users/usersPageControllerHelpers';
import type { UserWithRole } from '@/lib/users/usersPageHelpers';
import { buildUsersDeleteDialogOpenChangeHandler } from '@/lib/users/usersPageShellHelpers';

export function useUserDetailPage() {
	const { userId: routeUserId, tab: tabParam } = useParams<{ userId?: string; tab?: string }>();
	const navigate = useNavigate();
	const { user: authUser, isAdmin, isSiteAdmin, isLoading: authLoading } = useAuth();
	const { setBreadcrumbSuffix } = useBreadcrumb();

	const route = resolveUserDetailRouteState({
		routeUserId,
		authUserId: authUser?.id,
		isAdmin,
		isSiteAdmin,
		tabParam,
		authLoading,
	});

	const [user, setUser] = useState<UserDetailUser | null>(null);
	const [loading, setLoading] = useState(true);
	const [notFound, setNotFound] = useState(false);
	const [profileVersion, setProfileVersion] = useState(0);
	const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; user: UserWithRole } | null>(null);

	const reload = useCallback(async () => {
		if (!route.userId || !route.hasAccess) {
			setLoading(false);
			return;
		}
		setLoading(true);
		setNotFound(false);
		const { outcome, toastDescription } = await loadUserDetail(route.userId);
		if (toastDescription !== null) {
			toast.error('Fout bij laden gebruiker', { description: toastDescription });
		}
		applyUserDetailLoadOutcome(outcome, setUser, setNotFound);
		setLoading(false);
	}, [route.userId, route.hasAccess]);

	useEffect(() => {
		void profileVersion;
		void reload();
	}, [reload, profileVersion]);

	useEffect(() => {
		if (!user || isOwnProfileBasePath(route.basePath)) {
			setBreadcrumbSuffix([]);
			return;
		}
		setBreadcrumbSuffix([{ label: getDisplayName(user) }]);
		return () => setBreadcrumbSuffix([]);
	}, [user, route.basePath, setBreadcrumbSuffix]);

	const onTabChange = (tab: PersonDetailTabId) => {
		if (!route.basePath) return;
		navigate(resolvePersonDetailTabRoute(route.basePath, tab));
	};

	const onDeleteClick = useCallback(() => {
		if (!user) return;
		setDeleteDialog({ open: true, user });
	}, [user]);

	const confirmDelete = useCallback(async () => {
		if (!deleteDialog?.user) return;
		await runUserDelete({
			user: deleteDialog.user,
			isSiteAdmin,
			supabase,
			setDeleteDialog,
			loadUsers: async () => {
				navigate('/users');
			},
		});
	}, [deleteDialog, isSiteAdmin, navigate]);

	return {
		authLoading,
		hasAccess: route.hasAccess,
		loading,
		notFound,
		user,
		includeAgenda: route.includeAgenda,
		includeDanger: route.includeDanger,
		activeTab: route.activeTab,
		tabRedirectTo: route.tabRedirectTo,
		onTabChange,
		onUpdate: () => setProfileVersion((version) => version + 1),
		onDeleteClick,
		deleteDialog,
		deleteDialogOpenChange: buildUsersDeleteDialogOpenChangeHandler(setDeleteDialog),
		confirmDelete,
	};
}
