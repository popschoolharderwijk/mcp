import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { SubmitButton } from '@/components/ui/submit-button';

interface FormDialogFooterProps {
	onCancel: () => void;
	onSave: () => void;
	saving: boolean;
	disabled?: boolean;
	isEditing: boolean;
	submitOnForm?: boolean;
}

export function FormDialogFooter({
	onCancel,
	onSave,
	saving,
	disabled,
	isEditing,
	submitOnForm = false,
}: FormDialogFooterProps) {
	return (
		<DialogFooter>
			<Button type="button" variant="outline" onClick={onCancel}>
				Annuleren
			</Button>
			<SubmitButton
				type={submitOnForm ? 'submit' : 'button'}
				onClick={submitOnForm ? undefined : onSave}
				loading={saving}
				disabled={disabled}
			>
				{isEditing ? 'Opslaan' : 'Aanmaken'}
			</SubmitButton>
		</DialogFooter>
	);
}
