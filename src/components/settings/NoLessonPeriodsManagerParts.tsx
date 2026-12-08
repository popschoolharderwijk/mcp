import type { ComponentProps } from 'react';
import { CrudFormDeleteConfirmDialog, CrudFormDialogActions } from '@/components/ui/crud-form-dialog-actions';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
	resolveNoLessonPeriodEditorDialogTitle,
	resolveNoLessonPeriodEndDateChange,
	resolveNoLessonPeriodStartDateChange,
	shouldShowNoLessonPeriodEndDateError,
	shouldShowNoLessonPeriodWholeWeekError,
} from '@/lib/settings/noLessonPeriodEditorHelpers';
import type { NoLessonPeriodListItem } from '@/lib/settings/noLessonPeriodsManagerControllerHelpers';

interface NoLessonPeriodFormState {
	name: string;
	start_date: string;
	end_date: string;
	description: string;
}

interface NoLessonPeriodEditorDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	editing: NoLessonPeriodListItem | null;
	form: NoLessonPeriodFormState;
	onFormChange: (form: NoLessonPeriodFormState) => void;
	dialogActions: ComponentProps<typeof CrudFormDialogActions>;
}

function NoLessonPeriodDateValidation(props: { startDate: string; endDate: string }) {
	if (shouldShowNoLessonPeriodEndDateError(props.startDate, props.endDate)) {
		return <p className="text-xs text-destructive">Einddatum moet op of na startdatum liggen.</p>;
	}
	if (shouldShowNoLessonPeriodWholeWeekError(props.startDate, props.endDate)) {
		return (
			<p className="text-xs text-destructive">
				Periode moet minstens één hele week (maandag t/m zondag) bevatten.
			</p>
		);
	}
	return null;
}

function NoLessonPeriodDateFields(props: {
	form: NoLessonPeriodFormState;
	onFormChange: (form: NoLessonPeriodFormState) => void;
}) {
	const { form, onFormChange } = props;
	return (
		<>
			<div className="grid grid-cols-2 gap-4">
				<div className="space-y-2">
					<Label htmlFor="period-start">Startdatum</Label>
					<DatePicker
						id="period-start"
						value={form.start_date || null}
						onChange={(value) =>
							onFormChange({ ...form, ...resolveNoLessonPeriodStartDateChange(form, value) })
						}
					/>
				</div>
				<div className="space-y-2">
					<Label htmlFor="period-end">Einddatum</Label>
					<DatePicker
						id="period-end"
						value={form.end_date || null}
						onChange={(value) =>
							onFormChange({ ...form, ...resolveNoLessonPeriodEndDateChange(form, value) })
						}
					/>
				</div>
			</div>
			<p className="text-xs text-muted-foreground">
				Alleen hele weken (maandag t/m zondag) tellen. Begint de periode in het weekend, dan start de eerste
				vrije week op de maandag erna.
			</p>
			<NoLessonPeriodDateValidation startDate={form.start_date} endDate={form.end_date} />
		</>
	);
}

export function NoLessonPeriodEditorDialog({
	open,
	onOpenChange,
	editing,
	form,
	onFormChange,
	dialogActions,
}: NoLessonPeriodEditorDialogProps) {
	return (
		<>
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{resolveNoLessonPeriodEditorDialogTitle(editing)}</DialogTitle>
					</DialogHeader>
					<div className="space-y-4 py-2">
						<div className="space-y-2">
							<Label htmlFor="period-name">Naam</Label>
							<Input
								id="period-name"
								value={form.name}
								onChange={(event) => onFormChange({ ...form, name: event.target.value })}
								placeholder="Bijv. Kerstvakantie 2025"
							/>
						</div>
						<NoLessonPeriodDateFields form={form} onFormChange={onFormChange} />
						<div className="space-y-2">
							<Label htmlFor="period-description">Beschrijving (optioneel)</Label>
							<Textarea
								id="period-description"
								value={form.description}
								onChange={(event) => onFormChange({ ...form, description: event.target.value })}
								rows={2}
							/>
						</div>
					</div>
					<CrudFormDialogActions {...dialogActions} />
				</DialogContent>
			</Dialog>
			<CrudFormDeleteConfirmDialog {...dialogActions} />
		</>
	);
}
