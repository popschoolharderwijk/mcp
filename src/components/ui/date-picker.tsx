'use client';

import { startOfDay } from 'date-fns';
import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCalendar, LuChevronDown } from 'react-icons/lu';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DATE_FORMAT_UI_PLACEHOLDER, formatDateToDb, formatDbDateToUi, now } from '@/lib/date/date-format';
import {
	applyDatePickerDraftValidity,
	formatDbDateForInput,
	isDatePickerDraftSynced,
	parseDbDateValue,
	parseUiDateToDb,
} from '@/lib/date/datePickerHelpers';
import { cn } from '@/lib/utils';

interface DatePickerProps {
	/** Value in YYYY-MM-dd format */
	value: string | null;
	onChange: (value: string | null) => void;
	/** Inclusive lower bound for selectable dates (input calendar + typed parse). */
	minDate?: Date;
	/** Inclusive upper bound for selectable dates (input calendar + typed parse). */
	maxDate?: Date;
	placeholder?: string;
	disabled?: boolean;
	id?: string;
	className?: string;
	/** Calendar button aria-label. */
	calendarAriaLabel?: string;
	autoComplete?: string;
	/** Ref for the text input (e.g. autofocus). */
	triggerRef?: React.RefObject<HTMLInputElement | null>;
	/** Month/year dropdowns on the calendar (custom-trigger path). */
	captionLayout?: 'label' | 'dropdown';
	/** First month in the year dropdown range (custom-trigger path + captionLayout dropdown). */
	startMonth?: Date;
	/** Last month in the year dropdown range (custom-trigger path + captionLayout dropdown). */
	endMonth?: Date;
	/** Custom popover trigger (agenda toolbar). Replaces the typeable input. */
	trigger?: React.ReactElement;
	/** Marks the text input invalid for assistive tech (InputDatePicker path). */
	'aria-invalid'?: boolean;
	/** Links the text input to help/error text (InputDatePicker path). */
	'aria-describedby'?: string;
	/** Native required on the text input (InputDatePicker path). */
	required?: boolean;
}

/** Default last navigable month when callers do not pass maxDate/endMonth (allows future dates). */
function defaultCalendarEndMonth(reference: Date = now()): Date {
	return new Date(reference.getFullYear() + 5, 11);
}

function ButtonDatePicker({
	value,
	onChange,
	placeholder = DATE_FORMAT_UI_PLACEHOLDER,
	disabled = false,
	id,
	className,
	captionLayout = 'label',
	startMonth,
	endMonth,
	trigger,
	minDate,
	maxDate,
}: DatePickerProps) {
	const [open, setOpen] = React.useState(false);
	const selectedDate = parseDbDateValue(value);
	const dropdownStartMonth = startMonth ?? minDate ?? new Date(2000, 0);
	const dropdownEndMonth = endMonth ?? maxDate ?? defaultCalendarEndMonth();

	const handleSelect = (date: Date | undefined) => {
		if (!date) {
			onChange(null);
			return;
		}
		onChange(formatDateToDb(date));
		setOpen(false);
	};

	const defaultTrigger = (
		<Button
			id={id}
			variant="outline"
			disabled={disabled}
			data-empty={!value}
			className={cn(
				'w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground',
				className,
			)}
		>
			{value ? formatDbDateToUi(value) : <span>{placeholder}</span>}
			<LuChevronDown data-icon="inline-end" className="h-4 w-4 opacity-50" />
		</Button>
	);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>{trigger ?? defaultTrigger}</PopoverTrigger>
			<PopoverContent className="w-auto p-0" align="start">
				<Calendar
					mode="single"
					selected={selectedDate}
					onSelect={handleSelect}
					defaultMonth={selectedDate}
					captionLayout={captionLayout}
					startMonth={captionLayout === 'dropdown' ? dropdownStartMonth : undefined}
					endMonth={captionLayout === 'dropdown' ? dropdownEndMonth : undefined}
					disabled={buildInputCalendarDisabled(minDate, maxDate)}
				/>
			</PopoverContent>
		</Popover>
	);
}

function InputDatePicker({
	value,
	onChange,
	placeholder = DATE_FORMAT_UI_PLACEHOLDER,
	disabled = false,
	id,
	className,
	minDate,
	maxDate,
	calendarAriaLabel = 'Kies datum',
	autoComplete,
	triggerRef,
	'aria-invalid': ariaInvalid,
	'aria-describedby': ariaDescribedBy,
	required,
}: DatePickerProps) {
	const today = useMemo(() => startOfDay(now()), []);
	const range = useMemo(() => ({ minDate, maxDate }), [minDate, maxDate]);
	const [open, setOpen] = useState(false);
	const [text, setText] = useState(() => formatDbDateForInput(value));
	const inputRef = useRef<HTMLInputElement | null>(null);
	const textRef = useRef(text);
	const valueRef = useRef(value);
	const onChangeRef = useRef(onChange);
	const rangeRef = useRef(range);
	const todayRef = useRef(today);

	textRef.current = text;
	valueRef.current = value;
	onChangeRef.current = onChange;
	rangeRef.current = range;
	todayRef.current = today;

	useEffect(() => {
		setText(formatDbDateForInput(value));
	}, [value]);

	useEffect(() => {
		applyDatePickerDraftValidity(inputRef.current, text, value, range, today);
	}, [text, value, range, today]);

	useEffect(() => {
		return () => {
			if (!isDatePickerDraftSynced(textRef.current, valueRef.current, rangeRef.current, todayRef.current)) {
				onChangeRef.current(null);
			}
		};
	}, []);

	const setRefs = (node: HTMLInputElement | null) => {
		inputRef.current = node;
		if (triggerRef) {
			(triggerRef as React.MutableRefObject<HTMLInputElement | null>).current = node;
		}
		applyDatePickerDraftValidity(node, textRef.current, valueRef.current, range, today);
	};

	const selectedDate = parseDbDateValue(value);
	const startMonth = minDate ?? new Date(1900, 0);
	const endMonth = maxDate ?? defaultCalendarEndMonth(today);

	const applyText = (next: string) => {
		setText(next);
		const trimmed = next.trim();
		if (!trimmed) {
			onChange(null);
			return;
		}
		const db = parseUiDateToDb(next, range, today);
		if (db) {
			onChange(db);
		}
	};

	const handleBlur = () => {
		const trimmed = text.trim();
		if (!trimmed) {
			onChange(null);
			setText('');
			return;
		}
		const db = parseUiDateToDb(text, range, today);
		if (db) {
			onChange(db);
			setText(formatDbDateForInput(db));
		}
	};

	const handleSelect = (date: Date | undefined) => {
		if (!date) {
			onChange(null);
			setText('');
			setOpen(false);
			return;
		}
		const db = formatDateToDb(date);
		onChange(db);
		setText(formatDbDateForInput(db));
		setOpen(false);
	};

	return (
		<div className={cn('relative', className)}>
			<Input
				ref={setRefs}
				id={id}
				value={text}
				disabled={disabled}
				placeholder={placeholder}
				inputMode="numeric"
				autoComplete={autoComplete}
				required={required}
				className="pr-10"
				aria-invalid={ariaInvalid}
				aria-describedby={ariaDescribedBy}
				onChange={(event) => applyText(event.target.value)}
				onBlur={handleBlur}
			/>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						disabled={disabled}
						className="absolute right-0 top-0 h-10 w-10 text-muted-foreground"
						aria-label={calendarAriaLabel}
					>
						<LuCalendar className="h-4 w-4" />
					</Button>
				</PopoverTrigger>
				<PopoverContent className="w-auto p-0" align="end">
					<Calendar
						mode="single"
						selected={selectedDate}
						onSelect={handleSelect}
						defaultMonth={selectedDate}
						captionLayout="dropdown"
						startMonth={startMonth}
						endMonth={endMonth}
						disabled={buildInputCalendarDisabled(minDate, maxDate)}
					/>
				</PopoverContent>
			</Popover>
		</div>
	);
}

function buildInputCalendarDisabled(minDate?: Date, maxDate?: Date) {
	if (minDate && maxDate) return { before: minDate, after: maxDate };
	if (minDate) return { before: minDate };
	if (maxDate) return { after: maxDate };
	return undefined;
}

/**
 * Date picker: typeable dd-mm-jjjj input + calendar.
 * Pass `trigger` for a custom popover trigger (agenda toolbar).
 * Value is always YYYY-MM-dd; display uses Dutch dd-MM-yyyy (date-fns tokens).
 * Typed draft vs committed value is enforced with input.setCustomValidity.
 */
export function DatePicker(props: DatePickerProps) {
	if (props.trigger) {
		return <ButtonDatePicker {...props} />;
	}
	return <InputDatePicker {...props} />;
}
