import { StatusIndicator, type StatusTone } from '@/components/ui/status-indicator';

interface ActiveStatusIndicatorProps {
	active: boolean;
	className?: string;
}

function getActiveStatusLabel(active: boolean): 'Actief' | 'Inactief' {
	return active ? 'Actief' : 'Inactief';
}

function getActiveStatusTone(active: boolean): StatusTone {
	return active ? 'success' : 'muted';
}

export function ActiveStatusIndicator({ active, className }: ActiveStatusIndicatorProps) {
	return (
		<StatusIndicator
			tone={getActiveStatusTone(active)}
			label={getActiveStatusLabel(active)}
			className={className}
		/>
	);
}
