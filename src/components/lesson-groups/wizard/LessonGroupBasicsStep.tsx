import { useEffect } from 'react';
import type { LessonGroupWizardState } from '@/components/lesson-groups/wizard/useLessonGroupWizard';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { LessonTypeSelect } from '@/components/ui/lesson-type-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { frequencyLabels } from '@/lib/frequencies';
import { formatCentsNl } from '@/lib/stripe/paymentLinkPageHelpers';
import { classCapacityLabel } from '@/types/lesson-agreements';

interface LessonGroupBasicsStepProps {
	wizard: LessonGroupWizardState;
}

function lessonTypePlaceholder(lessonTypeCount: number): string {
	if (lessonTypeCount === 0) return 'Geen lestypen beschikbaar';
	return 'Selecteer lestype...';
}

function offeringPlaceholder(lessonTypeId: string | null): string {
	if (lessonTypeId) return 'Selecteer aanbod...';
	return 'Kies eerst een lestype';
}

function optionPlaceholder(offeringId: string | null): string {
	if (offeringId) return 'Selecteer duur en frequentie...';
	return 'Kies eerst een aanbod';
}

function shouldAutoSelectOfferingOption(wizard: LessonGroupWizardState): boolean {
	if (wizard.isEditMode) return false;
	if (wizard.form.offeringOptionId) return false;
	return wizard.offeringOptions.length === 1;
}

function autoSelectSingleOfferingOption(wizard: LessonGroupWizardState): void {
	if (!shouldAutoSelectOfferingOption(wizard)) return;
	const option = wizard.offeringOptions[0];
	if (!option) return;
	wizard.formUpdaters.setOfferingOption(option);
}

function LessonGroupOfferingSelect({ wizard }: LessonGroupBasicsStepProps) {
	const { form, formUpdaters, offerings, isEditMode } = wizard;
	return (
		<div>
			<Label htmlFor="lg-offering">Aanbod</Label>
			<Select
				value={form.offeringId ?? ''}
				onValueChange={(value) => formUpdaters.setOfferingId(value)}
				disabled={!form.lessonTypeId || isEditMode}
			>
				<SelectTrigger id="lg-offering">
					<SelectValue placeholder={offeringPlaceholder(form.lessonTypeId)} />
				</SelectTrigger>
				<SelectContent>
					{offerings.map((offering) => (
						<SelectItem key={offering.id} value={offering.id}>
							{offering.name} · {classCapacityLabel(offering.max_participants)} (
							{offering.min_participants}–{offering.max_participants})
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

function LessonGroupOptionSelect({ wizard }: LessonGroupBasicsStepProps) {
	const { form, formUpdaters, offeringOptions, isEditMode } = wizard;
	return (
		<div>
			<Label htmlFor="lg-option">Lesoptie</Label>
			<Select
				value={form.offeringOptionId ?? ''}
				onValueChange={(value) => {
					const option = offeringOptions.find((row) => row.id === value) ?? null;
					formUpdaters.setOfferingOption(option);
				}}
				disabled={!form.offeringId || isEditMode}
			>
				<SelectTrigger id="lg-option">
					<SelectValue placeholder={optionPlaceholder(form.offeringId)} />
				</SelectTrigger>
				<SelectContent>
					{offeringOptions.map((option) => (
						<SelectItem key={option.id} value={option.id}>
							{option.duration_minutes} min · {frequencyLabels[option.frequency]} ·{' '}
							{formatCentsNl(option.price_youth_cents)} / {formatCentsNl(option.price_adult_cents)}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}

export function LessonGroupBasicsStep({ wizard }: LessonGroupBasicsStepProps) {
	const { form, formUpdaters, lessonTypes, isEditMode } = wizard;

	useEffect(() => {
		autoSelectSingleOfferingOption(wizard);
	}, [wizard.form.offeringOptionId, wizard.formUpdaters, wizard.isEditMode, wizard.offeringOptions, wizard]);

	return (
		<div className="space-y-4 py-2">
			<div>
				<Label>Lestype</Label>
				<LessonTypeSelect
					options={lessonTypes}
					value={form.lessonTypeId}
					onChange={formUpdaters.setLessonTypeId}
					placeholder={lessonTypePlaceholder(lessonTypes.length)}
					disabled={isEditMode}
				/>
			</div>
			<LessonGroupOfferingSelect wizard={wizard} />
			<LessonGroupOptionSelect wizard={wizard} />
			<div className="grid grid-cols-2 gap-4">
				<div>
					<Label htmlFor="lg-start">Startdatum</Label>
					<DatePicker id="lg-start" value={form.startDate} onChange={formUpdaters.setStartDate} />
				</div>
				<div>
					<Label htmlFor="lg-end">Einddatum</Label>
					<DatePicker id="lg-end" value={form.endDate} onChange={formUpdaters.setEndDate} />
				</div>
			</div>
		</div>
	);
}
