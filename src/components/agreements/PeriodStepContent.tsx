import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';

interface PeriodStepContentProps {
	startDate: string;
	endDate: string;
	onStartDateChange: (date: string | null) => void;
	onEndDateChange: (date: string | null) => void;
	startDatePickerRef?: React.RefObject<HTMLInputElement | null>;
	startDateDisabled?: boolean;
	startDateHint?: string;
}

export function PeriodStepContent({
	startDate,
	endDate,
	onStartDateChange,
	onEndDateChange,
	startDatePickerRef,
	startDateDisabled = false,
	startDateHint,
}: PeriodStepContentProps) {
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
					<Label htmlFor="wizard-end">Einddatum</Label>
					<DatePicker id="wizard-end" value={endDate} onChange={onEndDateChange} />
				</div>
			</div>
		</div>
	);
}
