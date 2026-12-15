import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { pastDatePickerRange } from '@/lib/date/datePickerHelpers';
import { cn } from '@/lib/utils';

interface DateOfBirthFieldProps {
	id: string;
	value: string | null;
	onChange: (value: string | null) => void;
	className?: string;
	label?: string;
	disabled?: boolean;
	required?: boolean;
	'aria-describedby'?: string;
}

/** Date of birth: typeable dd-mm-yyyy + calendar, limited to past dates. */
export function DateOfBirthField({
	id,
	value,
	onChange,
	className,
	label = 'Geboortedatum',
	disabled = false,
	required = false,
	'aria-describedby': ariaDescribedBy,
}: DateOfBirthFieldProps) {
	return (
		<div className={cn('space-y-1.5', className)}>
			<Label htmlFor={id}>{label}</Label>
			<DatePicker
				id={id}
				value={value}
				onChange={onChange}
				disabled={disabled}
				required={required}
				{...pastDatePickerRange()}
				autoComplete="bday"
				calendarAriaLabel="Kies geboortedatum"
				aria-describedby={ariaDescribedBy}
			/>
		</div>
	);
}
