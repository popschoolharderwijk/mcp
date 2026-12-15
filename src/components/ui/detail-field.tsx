import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface DetailFieldsProps {
	children: ReactNode;
	className?: string;
	columns?: 1 | 2;
	/** Horizontal rules between rows (single-column lists). */
	divided?: boolean;
}

const DETAIL_FIELDS_COLUMNS_CLASS = {
	1: 'grid-cols-1',
	2: 'grid-cols-2',
} as const;

/** Labeled detail grid for dialogs/sections — fixed label/value and row spacing. */
export function DetailFields({ children, className, columns = 2, divided = false }: DetailFieldsProps) {
	return (
		<dl
			className={cn(
				'grid gap-x-3',
				DETAIL_FIELDS_COLUMNS_CLASS[columns],
				divided ? 'gap-y-0 divide-y divide-border [&>*]:py-3' : 'gap-y-4',
				className,
			)}
		>
			{children}
		</dl>
	);
}

export interface DetailFieldProps {
	label: ReactNode;
	children?: ReactNode;
	className?: string;
	valueClassName?: string;
	empty?: ReactNode;
	/** Optional trailing control (e.g. edit), aligned with the field. */
	actions?: ReactNode;
}

export function DetailField({ label, children, className, valueClassName, empty = '—', actions }: DetailFieldProps) {
	const showEmpty = children == null || children === '';
	const field = (
		<div className={cn('space-y-1', actions != null && 'min-w-0 flex-1', className)}>
			<dt className="text-xs font-medium text-muted-foreground">{label}</dt>
			<dd className={cn('m-0 text-sm', valueClassName)}>{showEmpty ? empty : children}</dd>
		</div>
	);

	if (actions == null) return field;

	return (
		<div className="flex items-start justify-between gap-3">
			{field}
			{actions}
		</div>
	);
}
