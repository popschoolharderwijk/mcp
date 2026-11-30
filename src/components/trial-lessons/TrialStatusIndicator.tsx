import { StatusIndicator } from '@/components/ui/status-indicator';
import { getTrialStatusLabel, getTrialStatusTone, type TrialLessonStatus } from '@/lib/trial-lessons/statusLabels';

interface TrialStatusIndicatorProps {
	status: TrialLessonStatus;
	audience: 'staff' | 'student';
	className?: string;
}

export function TrialStatusIndicator({ status, audience, className }: TrialStatusIndicatorProps) {
	return (
		<StatusIndicator
			tone={getTrialStatusTone(status)}
			label={getTrialStatusLabel(status, audience)}
			className={className}
		/>
	);
}
