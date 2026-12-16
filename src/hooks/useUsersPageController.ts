import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { AppRole } from '@/lib/roles';
import { fetchUsersPage } from '@/lib/users/usersPageControllerHelpers';
import { buildUsersColumns, buildUsersQuickFilterGroups, type UserWithRole } from '@/lib/users/usersPageHelpers';

interface UseUsersPageControllerParams {
	hasAccess: boolean;
	authLoading: boolean;
	currentUserId: string | undefined;
	currentPage: number;
	rowsPerPage: number;
	debouncedSearchQuery: string;
	selectedRole: AppRole | null | 'none';
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	setLoading: (loading: boolean) => void;
	setTotalCount: (count: number) => void;
	setSelectedRole: (value: AppRole | null | 'none') => void;
}

export function useUsersPageController(params: UseUsersPageControllerParams) {
	const {
		hasAccess,
		authLoading,
		currentUserId,
		currentPage,
		rowsPerPage,
		debouncedSearchQuery,
		selectedRole,
		sortColumn,
		sortDirection,
		setLoading,
		setTotalCount,
		setSelectedRole,
	} = params;
	const [users, setUsers] = useState<UserWithRole[]>([]);
	const [userFormDialog, setUserFormDialog] = useState<{ open: boolean; user: UserWithRole | null }>({
		open: false,
		user: null,
	});
	const loadSeqRef = useRef(0);

	const loadUsers = useCallback(() => {
		const seq = ++loadSeqRef.current;
		return fetchUsersPage({
			hasAccess,
			currentPage,
			rowsPerPage,
			debouncedSearchQuery,
			selectedRole,
			sortColumn,
			sortDirection,
			supabase,
			setLoading,
			setTotalCount,
			setUsers,
			isCurrent: () => loadSeqRef.current === seq,
		});
	}, [
		hasAccess,
		currentPage,
		rowsPerPage,
		debouncedSearchQuery,
		selectedRole,
		sortColumn,
		sortDirection,
		setLoading,
		setTotalCount,
	]);

	useEffect(() => {
		if (!authLoading) {
			void loadUsers();
		}
	}, [authLoading, loadUsers]);

	const quickFilterGroups = useMemo(
		() => buildUsersQuickFilterGroups(selectedRole, setSelectedRole),
		[selectedRole, setSelectedRole],
	);

	const columns = useMemo(() => buildUsersColumns(currentUserId), [currentUserId]);

	const handleEdit = useCallback((targetUser: UserWithRole) => {
		setUserFormDialog({ open: true, user: targetUser });
	}, []);

	const handleCreate = useCallback(() => {
		setUserFormDialog({ open: true, user: null });
	}, []);

	return {
		users,
		columns,
		quickFilterGroups,
		userFormDialog,
		setUserFormDialog,
		loadUsers,
		handleEdit,
		handleCreate,
	};
}
