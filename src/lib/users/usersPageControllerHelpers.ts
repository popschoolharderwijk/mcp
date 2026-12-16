import type { SupabaseClient } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { getInvokeErrorMessage } from '@/lib/auth/invokeError';
import { getDisplayName } from '@/lib/display-name';
import type { AppRole } from '@/lib/roles';
import { executePaginatedRpcLoad } from '@/lib/supabase/paginatedRpc';
import {
	applyPaginatedLoadOutcome,
	buildBasePaginatedRpcParams,
	type PaginatedLoadOutcome,
} from '@/lib/supabase/paginatedRpcHelpers';
import { mapUsersSortColumn, type UserWithRole } from '@/lib/users/usersPageHelpers';

function buildUsersPaginatedRpcParams(params: {
	currentPage: number;
	rowsPerPage: number;
	debouncedSearchQuery: string;
	selectedRole: AppRole | null | 'none';
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
}) {
	const base = buildBasePaginatedRpcParams({
		currentPage: params.currentPage,
		rowsPerPage: params.rowsPerPage,
		search: params.debouncedSearchQuery,
		sortColumn: mapUsersSortColumn(params.sortColumn),
		sortDirection: params.sortDirection,
		defaultSortDirection: 'asc',
	});
	return {
		...base,
		p_role: params.selectedRole === null ? null : params.selectedRole,
	};
}

type DeleteUserInvokeOutcome = 'success' | 'invoke-error' | 'response-error';

function resolveDeleteUserInvokeOutcome(
	invokeError: { message?: string } | null,
	data: { error?: string } | null | undefined,
): { outcome: DeleteUserInvokeOutcome; errorMessage: string | null } {
	if (invokeError) {
		return { outcome: 'invoke-error', errorMessage: invokeError.message ?? null };
	}
	if (data?.error) {
		return { outcome: 'response-error', errorMessage: data.error };
	}
	return { outcome: 'success', errorMessage: null };
}

interface FetchUsersPageParams {
	hasAccess: boolean;
	currentPage: number;
	rowsPerPage: number;
	debouncedSearchQuery: string;
	selectedRole: AppRole | null | 'none';
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	supabase: SupabaseClient;
	setLoading: (loading: boolean) => void;
	setTotalCount: (count: number) => void;
	setUsers: (users: UserWithRole[]) => void;
	isCurrent?: () => boolean;
}

type FetchUsersPageOutcome = PaginatedLoadOutcome<UserWithRole>;

interface ExecuteFetchUsersPageParams {
	hasAccess: boolean;
	currentPage: number;
	rowsPerPage: number;
	debouncedSearchQuery: string;
	selectedRole: AppRole | null | 'none';
	sortColumn: string | null;
	sortDirection: 'asc' | 'desc' | null;
	supabase: SupabaseClient;
	isCurrent?: () => boolean;
}

async function executeFetchUsersPage(params: ExecuteFetchUsersPageParams): Promise<FetchUsersPageOutcome> {
	return executePaginatedRpcLoad<UserWithRole, UserWithRole>({
		hasAccess: params.hasAccess,
		errorToast: 'Fout bij laden gebruikers',
		logLabel: 'users',
		isCurrent: params.isCurrent,
		invoke: () => params.supabase.rpc('get_users_paginated', buildUsersPaginatedRpcParams(params)),
		mapRow: (row) => row,
	});
}

export async function fetchUsersPage(params: FetchUsersPageParams): Promise<void> {
	params.setLoading(true);
	const outcome = await executeFetchUsersPage(params);
	if (params.isCurrent && !params.isCurrent()) {
		return;
	}
	const shouldStopLoading = applyPaginatedLoadOutcome(outcome, params.setUsers, params.setTotalCount);
	if (shouldStopLoading) {
		params.setLoading(false);
	}
}

interface RunUserDeleteParams {
	user: UserWithRole;
	isSiteAdmin: boolean;
	supabase: SupabaseClient;
	setDeleteDialog: (value: null) => void;
	loadUsers: () => Promise<void>;
}

type ExecuteUserDeleteOutcome =
	{ kind: 'success' } | { kind: 'invoke-error'; message: string } | { kind: 'response-error'; message: string };

async function executeUserDelete(params: {
	supabase: SupabaseClient;
	userId: string;
	isSiteAdmin: boolean;
}): Promise<ExecuteUserDeleteOutcome> {
	const { data, error: invokeError } = await params.supabase.functions.invoke('delete-user', {
		body: { userId: params.userId },
	});

	const invokeOutcome = resolveDeleteUserInvokeOutcome(invokeError, data);
	if (invokeOutcome.outcome === 'invoke-error') {
		const errorMessage = await getInvokeErrorMessage(invokeError, { isSiteAdmin: params.isSiteAdmin });
		return { kind: 'invoke-error', message: errorMessage };
	}

	if (invokeOutcome.outcome === 'response-error') {
		return { kind: 'response-error', message: invokeOutcome.errorMessage ?? 'Delete failed' };
	}

	return { kind: 'success' };
}

export async function runUserDelete(params: RunUserDeleteParams): Promise<void> {
	let outcome: ExecuteUserDeleteOutcome;
	try {
		outcome = await executeUserDelete({
			supabase: params.supabase,
			userId: params.user.user_id,
			isSiteAdmin: params.isSiteAdmin,
		});
	} catch (error) {
		console.error('Error deleting user:', error);
		toast.error('Fout bij verwijderen gebruiker', {
			description: 'Er is een netwerkfout opgetreden. Probeer het later opnieuw.',
		});
		throw error;
	}

	if (outcome.kind === 'invoke-error' || outcome.kind === 'response-error') {
		toast.error('Fout bij verwijderen gebruiker', { description: outcome.message });
		throw new Error(outcome.message);
	}

	toast.success('Gebruiker verwijderd', {
		description: `${getDisplayName(params.user)} is verwijderd.`,
	});

	params.setDeleteDialog(null);
	await params.loadUsers();
}
