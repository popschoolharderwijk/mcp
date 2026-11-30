import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import type { AppRole } from '@/lib/roles';
import { formatUserRoleLabel } from '@/lib/users/userFormHelpers';

interface UserRoleChangeConfirmDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	fromRole: AppRole | null;
	toRole: AppRole | null;
	onConfirm: () => Promise<void>;
}

export function UserRoleChangeConfirmDialog({
	open,
	onOpenChange,
	fromRole,
	toRole,
	onConfirm,
}: UserRoleChangeConfirmDialogProps) {
	return (
		<ConfirmDeleteDialog
			open={open}
			onOpenChange={onOpenChange}
			title="Rol wijzigen"
			description={
				<>
					Weet je zeker dat je de rol wilt wijzigen van <strong>{formatUserRoleLabel(fromRole)}</strong> naar{' '}
					<strong>{formatUserRoleLabel(toRole)}</strong>?
				</>
			}
			confirmLabel="Rol wijzigen"
			loadingLabel="Wijzigen..."
			onConfirm={onConfirm}
		/>
	);
}
