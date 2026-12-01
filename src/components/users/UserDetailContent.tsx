import { UserPageHeader } from '@/components/ui/user-page-header';
import { UserDetailTabs } from '@/components/users/UserDetailTabs';
import { UsersDeleteDialog } from '@/components/users/UsersPageParts';
import { type PersonDetailTabId, resolvePersonDetailPageShellClass } from '@/lib/profile/personDetailTabsHelpers';
import type { UserDetailUser } from '@/lib/users/userDetailPageHelpers';
import type { UserWithRole } from '@/lib/users/usersPageHelpers';

interface UserDetailContentProps {
	user: UserDetailUser;
	includeAgenda: boolean;
	includeDanger: boolean;
	activeTab: PersonDetailTabId;
	onTabChange: (tab: PersonDetailTabId) => void;
	onUpdate: () => void;
	onDeleteClick: () => void;
	deleteDialog: { open: boolean; user: UserWithRole } | null;
	onDeleteDialogOpenChange: (open: boolean) => void;
	onConfirmDelete: () => Promise<void>;
}

export function UserDetailContent({
	user,
	includeAgenda,
	includeDanger,
	activeTab,
	onTabChange,
	onUpdate,
	onDeleteClick,
	deleteDialog,
	onDeleteDialogOpenChange,
	onConfirmDelete,
}: UserDetailContentProps) {
	return (
		<div className={resolvePersonDetailPageShellClass(activeTab)}>
			<UserPageHeader profile={user} />
			<UserDetailTabs
				user={user}
				includeAgenda={includeAgenda}
				includeDanger={includeDanger}
				activeTab={activeTab}
				onTabChange={onTabChange}
				onUpdate={onUpdate}
				onDeleteClick={onDeleteClick}
			/>
			<UsersDeleteDialog
				deleteDialog={deleteDialog}
				onOpenChange={onDeleteDialogOpenChange}
				onConfirm={onConfirmDelete}
			/>
		</div>
	);
}
