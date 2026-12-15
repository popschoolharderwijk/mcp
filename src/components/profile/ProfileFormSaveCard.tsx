import { type FormEvent, type ReactNode, useId } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SubmitButton } from '@/components/ui/submit-button';

interface ProfileFormSaveCardProps {
	title: string;
	saving: boolean;
	onSave: () => void;
	children: ReactNode;
	/** When false, hide the save button (read-only). Default true. */
	canEdit?: boolean;
	/** When true, Opslaan is disabled (e.g. no unsaved changes). */
	disabled?: boolean;
}

export function ProfileFormSaveCard({
	title,
	saving,
	onSave,
	children,
	canEdit = true,
	disabled = false,
}: ProfileFormSaveCardProps) {
	const titleId = useId();

	const onSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!canEdit || disabled || saving) return;
		onSave();
	};

	return (
		<Card>
			<CardHeader className="pb-3">
				<CardTitle id={titleId}>{title}</CardTitle>
			</CardHeader>
			<CardContent>
				{canEdit ? (
					<form className="space-y-4" onSubmit={onSubmit} aria-labelledby={titleId} noValidate>
						{children}
						<div className="flex justify-end pt-2">
							<SubmitButton type="submit" loading={saving} disabled={disabled} loadingLabel="Opslaan...">
								Opslaan
							</SubmitButton>
						</div>
					</form>
				) : (
					<div className="space-y-4">{children}</div>
				)}
			</CardContent>
		</Card>
	);
}
