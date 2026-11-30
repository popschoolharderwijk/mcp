import type { Enums } from '@/integrations/supabase/types';

type TrialLessonStatus = Enums<'trial_lesson_status'>;

const TRIAL_STATUS_LABEL_STAFF: Record<TrialLessonStatus, string> = {
	scheduled: 'Ingepland',
	given: 'Gegeven',
	cancelled: 'Geannuleerd',
	agreement_requested: 'Wil doorgaan',
	agreement_declined: 'Stopt',
	agreement_created: 'Overeenkomst gemaakt',
};

const TRIAL_STATUS_LABEL_STUDENT: Record<TrialLessonStatus, string> = {
	scheduled: 'Ingepland',
	given: 'Gegeven',
	cancelled: 'Geannuleerd',
	agreement_requested: 'Doorgegeven: ik wil doorgaan',
	agreement_declined: 'Doorgegeven: ik stop',
	agreement_created: 'Overeenkomst gemaakt',
};

export function getTrialStatusLabel(status: TrialLessonStatus, audience: 'staff' | 'student'): string {
	const labels = audience === 'student' ? TRIAL_STATUS_LABEL_STUDENT : TRIAL_STATUS_LABEL_STAFF;
	return labels[status] ?? status;
}
