import { supabase } from '@/integrations/supabase/client';
import { normalizeTime } from '@/lib/time/time-format';
import { timeToMinutes } from '@/lib/time/time-range';
import type { AgendaEventSourceType } from '@/types/agenda-events';

export function trialLessonDurationMinutes(startTime: string, endTime: string): number {
	const start = timeToMinutes(startTime);
	const end = timeToMinutes(endTime);
	if (start === null || end === null) return 30;
	return Math.max(1, end - start);
}

/** Keep trial_lessons.scheduled_* aligned with the agenda slot staff see. */
export async function syncTrialLessonScheduleFromSlot(params: {
	sourceType: AgendaEventSourceType | null | undefined;
	sourceId: string | null | undefined;
	scheduledDate: string;
	scheduledStartTime: string;
	endTime: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
	if (params.sourceType !== 'trial_lesson' || !params.sourceId) return { ok: true };

	const { error } = await supabase
		.from('trial_lessons')
		.update({
			scheduled_date: params.scheduledDate,
			scheduled_start_time: normalizeTime(params.scheduledStartTime),
			duration_minutes: trialLessonDurationMinutes(params.scheduledStartTime, params.endTime),
		})
		.eq('id', params.sourceId);

	if (error) return { ok: false, message: 'Proefles-planning bijwerken mislukt' };
	return { ok: true };
}
