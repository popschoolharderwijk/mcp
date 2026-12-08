import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormDialogFooter } from '@/components/ui/form-dialog-footer';

export async function runAgreementDetailEditSave(params: {
	canSave: boolean;
	setSaving: (saving: boolean) => void;
	save: () => Promise<boolean>;
	onOpenChange: (open: boolean) => void;
	onSaved: () => void;
}): Promise<void> {
	if (!params.canSave) return;
	params.setSaving(true);
	const ok = await params.save();
	params.setSaving(false);
	if (!ok) return;
	params.onOpenChange(false);
	params.onSaved();
}

interface AgreementDetailEditDialogShellProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	saving: boolean;
	canSave: boolean;
	onSave: () => void;
	children: ReactNode;
	contentClassName?: string;
}

export function AgreementDetailEditDialogShell({
	open,
	onOpenChange,
	saving,
	canSave,
	onSave,
	children,
	contentClassName,
}: AgreementDetailEditDialogShellProps) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className={contentClassName}>
				<DialogHeader>
					<DialogTitle>Bewerken</DialogTitle>
				</DialogHeader>
				{children}
				<FormDialogFooter
					isEditing
					saving={saving}
					disabled={!canSave}
					onCancel={() => onOpenChange(false)}
					onSave={onSave}
				/>
			</DialogContent>
		</Dialog>
	);
}
