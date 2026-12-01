import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog';
import { getDisplayName } from '@/lib/display-name';
import { formatAgreementCount } from '@/lib/students/studentsPageHelpers';
import type { StudentWithAgreements } from '@/types/students';

interface StudentDeleteDialogProps {
	deleteDialog: {
		open: boolean;
		student: StudentWithAgreements;
	} | null;
	onOpenChange: (open: boolean) => void;
	onConfirm: () => Promise<void>;
}

export function StudentDeleteDialog({ deleteDialog, onOpenChange, onConfirm }: StudentDeleteDialogProps) {
	if (!deleteDialog) return null;

	return (
		<ConfirmDeleteDialog
			open={deleteDialog.open}
			onOpenChange={onOpenChange}
			title="Leerling verwijderen"
			description={
				<>
					Weet je zeker dat je <strong>{getDisplayName(deleteDialog.student) || 'deze leerling'}</strong> wilt
					verwijderen? Deze actie kan niet ongedaan worden gemaakt.
				</>
			}
			onConfirm={onConfirm}
			extraContent={
				<p className="text-sm text-muted-foreground">
					De gebruiker en alle gegevens van deze leerling worden permanent verwijderd, inclusief{' '}
					{formatAgreementCount(deleteDialog.student.agreements.length)}.
				</p>
			}
		/>
	);
}
