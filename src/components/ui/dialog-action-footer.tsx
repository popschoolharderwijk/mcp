import type { IconType } from 'react-icons';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { STATUS_TONE_OUTLINE_CLASS, type StatusTone } from '@/components/ui/status-indicator';
import { cn } from '@/lib/utils';

export interface DialogActionFooterItem {
	id: string;
	label: string;
	icon: IconType;
	variant?: 'outline' | 'default';
	tone?: StatusTone;
	disabled?: boolean;
	onClick: () => void;
}

interface DialogActionFooterProps {
	actions: DialogActionFooterItem[];
	onClose: () => void;
	closeLabel?: string;
	className?: string;
}

function dialogActionFooterLayoutClass(hasActions: boolean): string {
	return cn('flex-wrap gap-2 sm:space-x-0', hasActions ? 'sm:justify-between' : 'sm:justify-end');
}

function DialogActionFooterButton({ action }: { action: DialogActionFooterItem }) {
	const variant = action.variant ?? 'outline';
	const Icon = action.icon;
	const toneClass = variant === 'outline' && action.tone ? STATUS_TONE_OUTLINE_CLASS[action.tone] : undefined;
	return (
		<Button
			type="button"
			variant={variant}
			className={toneClass}
			onClick={action.onClick}
			disabled={action.disabled}
		>
			<Icon className="h-4 w-4 mr-2" />
			{action.label}
		</Button>
	);
}

/** Detail-dialog footer: status-colored actions on the left, dismiss on the right. */
export function DialogActionFooter({ actions, onClose, closeLabel = 'Sluiten', className }: DialogActionFooterProps) {
	const hasActions = actions.length > 0;
	return (
		<DialogFooter className={cn(dialogActionFooterLayoutClass(hasActions), className)}>
			{hasActions ? (
				<div className="flex flex-wrap gap-2 order-last sm:order-none">
					{actions.map((action) => (
						<DialogActionFooterButton key={action.id} action={action} />
					))}
				</div>
			) : null}
			<Button type="button" variant="outline" onClick={onClose}>
				{closeLabel}
			</Button>
		</DialogFooter>
	);
}
