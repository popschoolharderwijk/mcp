import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface DetailFieldsProps {
	children: ReactNode;
	className?: string;
	columns?: 1 | 2;
}

const DETAIL_FIELDS_COLUMNS_CLASS = {
	1: 'grid-cols-1',
	2: 'grid-cols-2',
} as const;

/** Labeled detail grid for dialogs/sections — fixed label/value and row spacing. */
export function DetailFields({ children, className, columns = 2 }: DetailFieldsProps) {
	return <dl className={cn('grid gap-x-3 gap-y-4', DETAIL_FIELDS_COLUMNS_CLASS[columns], className)}>{children}</dl>;
}

export interface DetailFieldProps {
	label: ReactNode;
	children?: ReactNode;
	className?: string;
	valueClassName?: string;
	empty?: ReactNode;
}

export function DetailField({ label, children, className, valueClassName, empty = '—' }: DetailFieldProps) {
	const showEmpty = children == null || children === '';
	return (
		<div className={cn('space-y-1', className)}>
			<dt className="text-xs font-medium text-muted-foreground">{label}</dt>
			<dd className={cn('m-0 text-sm', valueClassName)}>{showEmpty ? empty : children}</dd>
		</div>
	);
}
