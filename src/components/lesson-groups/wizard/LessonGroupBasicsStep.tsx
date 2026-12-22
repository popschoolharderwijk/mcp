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

export function LessonGroupBasicsStep({ wizard }: LessonGroupBasicsStepProps) {
	const { form, formUpdaters, lessonTypes, offerings, offeringOptions, isEditMode } = wizard;

	useEffect(() => {
		if (isEditMode || form.offeringOptionId || offeringOptions.length !== 1) return;
		const option = offeringOptions[0];
		if (option) formUpdaters.setOfferingOption(option);
	}, [form.offeringOptionId, formUpdaters, isEditMode, offeringOptions]);

	return (
		<div className="space-y-4 py-2">
			<div>
				<Label>Lestype</Label>
				<LessonTypeSelect
					options={lessonTypes}
					value={form.lessonTypeId}
					onChange={formUpdaters.setLessonTypeId}
					placeholder={lessonTypes.length === 0 ? 'Geen lestypen beschikbaar' : 'Selecteer lestype...'}
					disabled={isEditMode}
				/>
			</div>
			<div>
				<Label>Aanbod</Label>
				<Select
					value={form.offeringId ?? ''}
					onValueChange={(value) => formUpdaters.setOfferingId(value)}
					disabled={!form.lessonTypeId || isEditMode}
				>
					<SelectTrigger>
						<SelectValue
							placeholder={form.lessonTypeId ? 'Selecteer aanbod...' : 'Kies eerst een lestype'}
						/>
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
			<div>
				<Label>Lesoptie</Label>
				<Select
					value={form.offeringOptionId ?? ''}
					onValueChange={(value) => {
						const option = offeringOptions.find((row) => row.id === value) ?? null;
						formUpdaters.setOfferingOption(option);
					}}
					disabled={!form.offeringId || isEditMode}
				>
					<SelectTrigger>
						<SelectValue
							placeholder={form.offeringId ? 'Selecteer duur en frequentie...' : 'Kies eerst een aanbod'}
						/>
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
