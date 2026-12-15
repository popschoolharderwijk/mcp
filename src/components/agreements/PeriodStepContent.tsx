import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { resolveWizardPeriodEndFeedback } from '@/lib/agreements/commitmentHelpers';

interface PeriodStepContentProps {
	startDate: string;
	endDate: string;
	onStartDateChange: (date: string | null) => void;
	onEndDateChange: (date: string | null) => void;
	startDatePickerRef?: React.RefObject<HTMLInputElement | null>;
	startDateDisabled?: boolean;
	startDateHint?: string;
	minCommitmentMonths?: number;
	/** When set (period edit), validate against this floor instead of recomputing from months. */
	commitmentEnd?: string | null;
}

const WIZARD_END_FEEDBACK_ID = 'wizard-end-feedback';

export function PeriodStepContent({
	startDate,
	endDate,
	onStartDateChange,
	onEndDateChange,
	startDatePickerRef,
	startDateDisabled = false,
	startDateHint,
	minCommitmentMonths,
	commitmentEnd,
}: PeriodStepContentProps) {
	const endFeedback = resolveWizardPeriodEndFeedback(startDate, endDate, minCommitmentMonths, commitmentEnd);
	const endInvalid = endFeedback.tone === 'error';
	const endFeedbackClass = endInvalid ? 'text-xs text-destructive' : 'text-xs text-muted-foreground';

	return (
		<div className="space-y-4 py-4">
			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-2">
					<Label htmlFor="wizard-start">Startdatum</Label>
					<DatePicker
						id="wizard-start"
						value={startDate}
						onChange={onStartDateChange}
						triggerRef={startDatePickerRef}
						disabled={startDateDisabled}
					/>
					{startDateHint ? <p className="text-xs text-muted-foreground">{startDateHint}</p> : null}
				</div>
				<div className="space-y-2">
					<Label htmlFor="wizard-end">Einddatum (optioneel)</Label>
					<DatePicker
						id="wizard-end"
						value={endDate}
						onChange={onEndDateChange}
						aria-invalid={endInvalid}
						aria-describedby={WIZARD_END_FEEDBACK_ID}
					/>
					<p id={WIZARD_END_FEEDBACK_ID} className={endFeedbackClass}>
						{endFeedback.message}
					</p>
				</div>
			</div>
		</div>
	);
}
