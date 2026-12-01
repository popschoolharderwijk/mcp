import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { getDisplayName } from '@/lib/display-name';
import type { UserWithRole } from '@/lib/users/usersPageHelpers';

interface UsersDeleteDialogProps {
	deleteDialog: { open: boolean; user: UserWithRole } | null;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => Promise<void>;
}

export function UsersDeleteDialog({ deleteDialog, onOpenChange, onConfirm }: UsersDeleteDialogProps) {
	if (!deleteDialog) return null;

	return (
		<ConfirmDeleteDialog
			open={deleteDialog.open}
			onOpenChange={onOpenChange}
			title="Gebruiker verwijderen"
			description={
				<>
					Weet je zeker dat je <strong>{getDisplayName(deleteDialog.user)}</strong> wilt verwijderen? Deze
					actie kan niet ongedaan worden gemaakt.
					<p className="mt-2 text-muted-foreground">
						Alle gegevens van deze gebruiker worden permanent verwijderd, inclusief rollen en gerelateerde
						data.
					</p>
				</>
			}
			onConfirm={onConfirm}
		/>
	);
}

export function buildUsersRowActions(input: { canManage: boolean; onEdit: (user: UserWithRole) => void }) {
	if (!input.canManage) return undefined;
	return { onEdit: input.onEdit };
}
