import { useState } from 'react';
import { LuTriangleAlert } from 'react-icons/lu';
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { SubmitButton } from '@/components/ui/submit-button';

interface ConfirmDeleteDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: React.ReactNode;
	onConfirm: () => Promise<void>;
	extraContent?: React.ReactNode;
	cancelLabel?: string;
	confirmLabel?: string;
	loadingLabel?: string;
}

export function ConfirmDeleteDialog({
	open,
	onOpenChange,
	title,
	description,
	onConfirm,
	extraContent,
	cancelLabel = 'Annuleren',
	confirmLabel = 'Verwijderen',
	loadingLabel = 'Verwijderen...',
}: ConfirmDeleteDialogProps) {
	const [loading, setLoading] = useState(false);

	const handleConfirm = async () => {
		setLoading(true);
		try {
			await onConfirm();
			onOpenChange(false);
		} catch {
			// Failure stays in the dialog; caller surfaces the error.
		} finally {
			setLoading(false);
		}
	};

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogMedia className="bg-destructive-muted text-destructive-on-surface">
						<LuTriangleAlert className="h-6 w-6" />
					</AlertDialogMedia>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription asChild>
						<div>{description}</div>
					</AlertDialogDescription>
				</AlertDialogHeader>
				{extraContent ? <div className="space-y-4 py-4">{extraContent}</div> : null}
				<AlertDialogFooter>
					<AlertDialogCancel asChild>
						<Button variant="outline" disabled={loading} autoFocus>
							{cancelLabel}
						</Button>
					</AlertDialogCancel>
					<SubmitButton
						variant="destructive"
						loading={loading}
						loadingLabel={loadingLabel}
						onClick={handleConfirm}
					>
						{confirmLabel}
					</SubmitButton>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
