import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type StatusTone = 'muted' | 'info' | 'warning' | 'primary' | 'success' | 'destructive';

/** Label uses *-on-surface (≥4.5:1 on background); dot keeps the bright fill token. */
const TONE_CLASSES: Record<StatusTone, { text: string; dot: string }> = {
	muted: { text: 'text-muted-foreground', dot: 'bg-muted-foreground' },
	info: { text: 'text-info-on-surface', dot: 'bg-info' },
	warning: { text: 'text-warning-on-surface', dot: 'bg-warning' },
	primary: { text: 'text-primary-on-surface', dot: 'bg-primary' },
	success: { text: 'text-success-on-surface', dot: 'bg-success' },
	destructive: { text: 'text-destructive-on-surface', dot: 'bg-destructive' },
};

/** Outline button text/hover fills keyed by status tone (e.g. trial action buttons). */
export const STATUS_TONE_OUTLINE_CLASS: Record<StatusTone, string> = {
	muted: '',
	info: 'text-info-on-surface hover:bg-info-muted hover:text-info-on-surface',
	warning: 'text-warning-on-surface hover:bg-warning-muted hover:text-warning-on-surface',
	primary: 'text-primary-on-surface hover:bg-primary-muted hover:text-primary-on-surface',
	success: 'text-success-on-surface hover:bg-success-muted hover:text-success-on-surface',
	destructive: 'text-destructive-on-surface hover:bg-destructive-muted hover:text-destructive-on-surface',
};

export interface StatusIndicatorProps {
	tone: StatusTone;
	label: ReactNode;
	className?: string;
}

export function StatusIndicator({ tone, label, className }: StatusIndicatorProps) {
	const classes = TONE_CLASSES[tone];
	return (
		<span
			className={cn(
				'status-indicator inline-flex items-center gap-2 text-sm font-medium',
				classes.text,
				className,
			)}
		>
			<span className={cn('status-indicator__dot size-2.5 shrink-0 rounded-full', classes.dot)} aria-hidden />
			{label}
		</span>
	);
}
