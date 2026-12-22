import type { Dispatch, SetStateAction } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FormDialogFooter } from '@/components/ui/form-dialog-footer';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { OfferingFormState } from '@/pages/lesson-type-info/types';
import type {
	EmptyClassPolicy,
	OfferingEventMode,
	OfferingPaymentMode,
	OfferingSignupPolicy,
} from '@/types/lesson-agreements';

interface LessonTypeOfferingEditDialogProps {
	open: boolean;
	isEditing: boolean;
	form: OfferingFormState;
	setForm: Dispatch<SetStateAction<OfferingFormState>>;
	onClose: () => void;
	onSave: () => void;
	saving: boolean;
}

function RadioChoice<T extends string>({
	id,
	label,
	value,
	options,
	onChange,
}: {
	id: string;
	label: string;
	value: T;
	options: ReadonlyArray<{ value: T; label: string }>;
	onChange: (value: T) => void;
}) {
	return (
		<fieldset className="space-y-2">
			<legend className="text-sm font-medium">{label}</legend>
			<RadioGroup
				id={id}
				value={value}
				onValueChange={(next) => onChange(next as T)}
				className="flex flex-col gap-2"
			>
				{options.map((option) => (
					<label
						key={option.value}
						htmlFor={`${id}-${option.value}`}
						className="flex cursor-pointer items-center gap-2"
					>
						<RadioGroupItem value={option.value} id={`${id}-${option.value}`} />
						<span className="text-sm">{option.label}</span>
					</label>
				))}
			</RadioGroup>
		</fieldset>
	);
}

export function LessonTypeOfferingEditDialog({
	open,
	isEditing,
	form,
	setForm,
	onClose,
	onSave,
	saving,
}: LessonTypeOfferingEditDialogProps) {
	if (!open) return null;

	return (
		<Dialog open onOpenChange={(nextOpen) => !nextOpen && onClose()}>
			<DialogContent className="max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{isEditing ? 'Aanbod bewerken' : 'Aanbod toevoegen'}</DialogTitle>
				</DialogHeader>
				<form
					className="grid gap-4 py-2"
					onSubmit={(event) => {
						event.preventDefault();
						onSave();
					}}
				>
					<div className="space-y-2">
						<Label htmlFor="offering-name">
							Naam <span className="text-destructive">*</span>
						</Label>
						<Input
							id="offering-name"
							name="name"
							value={form.name}
							onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
							required
						/>
					</div>

					<RadioChoice<OfferingPaymentMode>
						id="offering-payment"
						label="Betaling"
						value={form.payment_mode}
						options={[
							{ value: 'subscription', label: 'Abonnement' },
							{ value: 'one_off', label: 'Eenmalig' },
						]}
						onChange={(payment_mode) => setForm((prev) => ({ ...prev, payment_mode }))}
					/>

					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label htmlFor="offering-min-participants">Min. deelnemers</Label>
							<Input
								id="offering-min-participants"
								name="min_participants"
								inputMode="numeric"
								value={form.min_participants}
								onChange={(event) =>
									setForm((prev) => ({ ...prev, min_participants: event.target.value }))
								}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="offering-max-participants">Max. deelnemers</Label>
							<Input
								id="offering-max-participants"
								name="max_participants"
								inputMode="numeric"
								value={form.max_participants}
								onChange={(event) =>
									setForm((prev) => ({ ...prev, max_participants: event.target.value }))
								}
							/>
						</div>
					</div>

					<RadioChoice<OfferingEventMode>
						id="offering-event-mode"
						label="Planning"
						value={form.event_mode}
						options={[
							{ value: 'recurring', label: 'Terugkerend' },
							{ value: 'fixed_series', label: 'Vaste reeks' },
						]}
						onChange={(event_mode) =>
							setForm((prev) => ({
								...prev,
								event_mode,
								series_lesson_count: event_mode === 'fixed_series' ? prev.series_lesson_count : '',
							}))
						}
					/>

					{form.event_mode === 'fixed_series' && (
						<div className="space-y-2">
							<Label htmlFor="offering-series-count">Aantal lessen</Label>
							<Input
								id="offering-series-count"
								name="series_lesson_count"
								inputMode="numeric"
								value={form.series_lesson_count}
								onChange={(event) =>
									setForm((prev) => ({ ...prev, series_lesson_count: event.target.value }))
								}
							/>
						</div>
					)}

					<RadioChoice<EmptyClassPolicy>
						id="offering-empty-policy"
						label="Lege klas"
						value={form.empty_class_policy}
						options={[
							{ value: 'keep', label: 'Open houden' },
							{ value: 'close', label: 'Sluiten' },
						]}
						onChange={(empty_class_policy) => setForm((prev) => ({ ...prev, empty_class_policy }))}
					/>

					<RadioChoice<OfferingSignupPolicy>
						id="offering-signup-policy"
						label="Aanmelden"
						value={form.signup_policy}
						options={[
							{ value: 'join_class', label: 'Leerling kiest een klas' },
							{ value: 'staff_assigned', label: 'Medewerker wijst een klas toe' },
						]}
						onChange={(signup_policy) => setForm((prev) => ({ ...prev, signup_policy }))}
					/>

					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label htmlFor="offering-min-age">Min. leeftijd</Label>
							<Input
								id="offering-min-age"
								name="min_age"
								inputMode="decimal"
								placeholder="geen"
								value={form.min_age}
								onChange={(event) => setForm((prev) => ({ ...prev, min_age: event.target.value }))}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="offering-max-age">Max. leeftijd</Label>
							<Input
								id="offering-max-age"
								name="max_age"
								inputMode="decimal"
								placeholder="geen"
								value={form.max_age}
								onChange={(event) => setForm((prev) => ({ ...prev, max_age: event.target.value }))}
							/>
						</div>
					</div>

					<label className="flex cursor-pointer items-center gap-2">
						<input
							type="checkbox"
							name="is_active"
							checked={form.is_active}
							onChange={(event) => setForm((prev) => ({ ...prev, is_active: event.target.checked }))}
							className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
						/>
						<span className="text-sm font-medium">Actief</span>
					</label>
					<FormDialogFooter
						onCancel={onClose}
						onSave={onSave}
						saving={saving}
						isEditing={isEditing}
						submitOnForm
					/>
				</form>
			</DialogContent>
		</Dialog>
	);
}
