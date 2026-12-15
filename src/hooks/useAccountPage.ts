import { useEffect, useState } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { useAccountActions } from '@/hooks/useAccountActions';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
	type AccountTab,
	resolveAccountTabRedirect,
	resolveAccountTabRoute,
} from '@/lib/account/accountPageControllerHelpers';

export type { AccountTab };

export function navigateToAccountTab(navigate: NavigateFunction, tab: AccountTab): void {
	navigate(resolveAccountTabRoute(tab), { replace: true });
}

export function useAccountPage(navigate: NavigateFunction, defaultTab: AccountTab) {
	const { user } = useAuth();
	const [hasStudentRecord, setHasStudentRecord] = useState(false);
	const [studentCheckLoading, setStudentCheckLoading] = useState(true);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
	const [deleting, setDeleting] = useState(false);

	const { handleDeleteAccount } = useAccountActions({
		setDeleting,
		navigate,
	});

	useEffect(() => {
		if (!user?.id) {
			setHasStudentRecord(false);
			setStudentCheckLoading(false);
			return;
		}

		setStudentCheckLoading(true);
		void supabase
			.from('students')
			.select('user_id')
			.eq('user_id', user.id)
			.maybeSingle()
			.then(({ data, error }) => {
				if (error) {
					console.error('Error checking student record:', error);
					setHasStudentRecord(false);
				} else {
					setHasStudentRecord(Boolean(data));
				}
				setStudentCheckLoading(false);
			});
	}, [user?.id]);

	useEffect(() => {
		if (studentCheckLoading) return;
		const redirectTab = resolveAccountTabRedirect(defaultTab, hasStudentRecord);
		if (redirectTab) {
			navigateToAccountTab(navigate, redirectTab);
		}
	}, [defaultTab, hasStudentRecord, navigate, studentCheckLoading]);

	const closeDeleteDialog = () => {
		setDeleteDialogOpen(false);
		setDeleteConfirmEmail('');
	};

	return {
		user,
		loading: studentCheckLoading,
		hasStudentRecord,
		deleteDialogOpen,
		setDeleteDialogOpen,
		deleteConfirmEmail,
		setDeleteConfirmEmail,
		deleting,
		handleDeleteAccount,
		closeDeleteDialog,
	};
}
