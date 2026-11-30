import type { StatusTone } from '@/components/ui/status-indicator';
import type { Enums } from '@/integrations/supabase/types';

export type TrialLessonStatus = Enums<'trial_lesson_status'>;

export const TRIAL_LESSON_STATUS_FILTER_OPEN = 'open';

const TRIAL_STATUS_META = {
	scheduled: { open: true, tone: 'info', staff: 'Ingepland', student: 'Ingepland' },
	given: { open: true, tone: 'warning', staff: 'Gegeven', student: 'Gegeven' },
	agreement_requested: {
		open: true,
		tone: 'primary',
		staff: 'Wil doorgaan',
		student: 'Doorgegeven: ik wil doorgaan',
	},
	agreement_declined: {
		open: false,
		tone: 'destructive',
		staff: 'Stopt',
		student: 'Doorgegeven: ik stop',
	},
	agreement_created: {
		open: false,
		tone: 'success',
		staff: 'Overeenkomst gemaakt',
		student: 'Overeenkomst gemaakt',
	},
	cancelled: { open: false, tone: 'destructive', staff: 'Geannuleerd', student: 'Geannuleerd' },
} as const satisfies Record<TrialLessonStatus, { open: boolean; tone: StatusTone; staff: string; student: string }>;

export const TRIAL_STATUS_FILTER_ORDER = Object.keys(TRIAL_STATUS_META) as TrialLessonStatus[];

export function getTrialStatusLabel(status: TrialLessonStatus, audience: 'staff' | 'student'): string {
	const meta = TRIAL_STATUS_META[status];
	return audience === 'student' ? meta.student : meta.staff;
}

export function getTrialStatusTone(status: TrialLessonStatus): StatusTone {
	return TRIAL_STATUS_META[status].tone;
}

export function trialLessonMatchesStatusFilter(status: TrialLessonStatus, filter: string | null): boolean {
	if (!filter) return true;
	if (filter === TRIAL_LESSON_STATUS_FILTER_OPEN) return TRIAL_STATUS_META[status].open;
	return status === filter;
}
