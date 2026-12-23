import type { Dispatch, SetStateAction } from 'react';
import { LuLoaderCircle } from 'react-icons/lu';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { formatLessonFormSignupPolicy } from '@/lib/lesson-forms/lessonFormDisplayHelpers';
import { deriveLessonFormPolicies } from '@/lib/lesson-forms/linkedLessonFormsHelpers';
import type { OfferingFormState } from '@/pages/lesson-type-info/types';
import type { LessonFormEventMode, LessonFormPaymentMode } from '@/types/lesson-agreements';

interface LessonFormCardProps {
	form: OfferingFormState;
	setForm: Dispatch<SetStateAction<OfferingFormState>>;
	onSubmit: () => void;
	canSubmit: boolean;
	submitting: boolean;
	submitLabel: string;
	savingLabel: string;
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

function LessonFormSeriesCountField({
	form,
	setForm,
}: {
	form: OfferingFormState;
	setForm: Dispatch<SetStateAction<OfferingFormState>>;
}) {
	if (form.event_mode !== 'fixed_series') return null;
	return (
		<div className="space-y-2">
			<Label htmlFor="lesson-form-series-count">Aantal lessen</Label>
			<Input
				id="lesson-form-series-count"
				name="series_lesson_count"
				inputMode="numeric"
				value={form.series_lesson_count}
				onChange={(event) => setForm((prev) => ({ ...prev, series_lesson_count: event.target.value }))}
			/>
		</div>
	);
}

function LessonFormSubmitButton({
	canSubmit,
	submitting,
	submitLabel,
	savingLabel,
}: {
	canSubmit: boolean;
	submitting: boolean;
	submitLabel: string;
	savingLabel: string;
}) {
	return (
		<Button type="submit" disabled={!canSubmit || submitting}>
			{submitting ? (
				<>
					<LuLoaderCircle className="mr-2 h-4 w-4 animate-spin" />
					{savingLabel}
				</>
			) : (
				submitLabel
			)}
		</Button>
	);
}

export function LessonFormCard({
	form,
	setForm,
	onSubmit,
	canSubmit,
	submitting,
	submitLabel,
	savingLabel,
}: LessonFormCardProps) {
	const policies = deriveLessonFormPolicies(form.payment_mode, form.event_mode);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Lesvorm</CardTitle>
				<CardDescription>
					Schoolbrede vorm: betaling, capaciteit, planning en leeftijd. Aanmeld- en lege-klasbeleid volgen uit
					betaling en planning.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					className="grid gap-4"
					onSubmit={(event) => {
						event.preventDefault();
						onSubmit();
					}}
				>
					<div className="space-y-2">
						<Label htmlFor="lesson-form-name">
							Naam <span className="text-destructive">*</span>
						</Label>
						<Input
							id="lesson-form-name"
							name="name"
							value={form.name}
							onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
							required
						/>
					</div>

					<RadioChoice<LessonFormPaymentMode>
						id="lesson-form-payment"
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
							<Label htmlFor="lesson-form-min-participants">Min. deelnemers</Label>
							<Input
								id="lesson-form-min-participants"
								name="min_participants"
								inputMode="numeric"
								value={form.min_participants}
								onChange={(event) =>
									setForm((prev) => ({ ...prev, min_participants: event.target.value }))
								}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="lesson-form-max-participants">Max. deelnemers</Label>
							<Input
								id="lesson-form-max-participants"
								name="max_participants"
								inputMode="numeric"
								value={form.max_participants}
								onChange={(event) =>
									setForm((prev) => ({ ...prev, max_participants: event.target.value }))
								}
							/>
						</div>
					</div>

					<RadioChoice<LessonFormEventMode>
						id="lesson-form-event-mode"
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

					<LessonFormSeriesCountField form={form} setForm={setForm} />

					<p className="text-sm text-muted-foreground">
						Lege klas: {policies.empty_class_policy === 'keep' ? 'open houden' : 'sluiten'}
						{' · '}
						Aanmelden: {formatLessonFormSignupPolicy(policies.signup_policy)}
					</p>

					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label htmlFor="lesson-form-min-age">Min. leeftijd</Label>
							<Input
								id="lesson-form-min-age"
								name="min_age"
								inputMode="decimal"
								placeholder="geen"
								value={form.min_age}
								onChange={(event) => setForm((prev) => ({ ...prev, min_age: event.target.value }))}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="lesson-form-max-age">Max. leeftijd</Label>
							<Input
								id="lesson-form-max-age"
								name="max_age"
								inputMode="decimal"
								placeholder="geen"
								value={form.max_age}
								onChange={(event) => setForm((prev) => ({ ...prev, max_age: event.target.value }))}
							/>
						</div>
					</div>

					<div className="flex min-h-11 items-center gap-2">
						<input
							id="lesson-form-is-active"
							type="checkbox"
							name="is_active"
							checked={form.is_active}
							onChange={(event) => setForm((prev) => ({ ...prev, is_active: event.target.checked }))}
							className="h-4 w-4 accent-primary"
						/>
						<label htmlFor="lesson-form-is-active" className="cursor-pointer text-sm font-medium">
							Actief
						</label>
					</div>

					<div className="flex gap-2 pt-2">
						<LessonFormSubmitButton
							canSubmit={canSubmit}
							submitting={submitting}
							submitLabel={submitLabel}
							savingLabel={savingLabel}
						/>
					</div>
				</form>
			</CardContent>
		</Card>
	);
}
