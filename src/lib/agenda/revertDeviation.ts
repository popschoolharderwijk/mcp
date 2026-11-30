import { supabase } from '@/integrations/supabase/client';
import { syncTrialLessonScheduleFromSlot } from '@/lib/agenda/syncTrialLessonScheduleHelpers';

export interface RevertDeviationParams {
	eventId: string;
	originalDate: string;
}

export type RevertDeviationResult = { ok: true; message: string } | { ok: false; message: string };

export async function revertDeviation(params: RevertDeviationParams): Promise<RevertDeviationResult> {
	const { eventId, originalDate } = params;

	const { data: agendaEvent, error: eventError } = await supabase
		.from('agenda_events')
		.select('source_type, source_id, start_date, start_time, end_time')
		.eq('id', eventId)
		.maybeSingle();
	if (eventError) return { ok: false, message: 'Fout bij terugzetten' };

	const { data, error } = await supabase.rpc('ensure_week_shows_original_slot', {
		p_event_id: eventId,
		p_week_date: originalDate,
		p_scope: 'only_this',
	});

	if (error) return { ok: false, message: 'Fout bij terugzetten' };

	if (agendaEvent) {
		const syncError = await syncTrialLessonScheduleFromSlot({
			sourceType: agendaEvent.source_type,
			sourceId: agendaEvent.source_id,
			scheduledDate: agendaEvent.start_date,
			scheduledStartTime: agendaEvent.start_time,
			endTime: agendaEvent.end_time ?? agendaEvent.start_time,
		});
		if (syncError) return { ok: false, message: syncError };
	}

	const message =
		data === 'recurring_deleted'
			? 'Terugkerende wijziging verwijderd'
			: data === 'recurring_ended'
				? 'Terugkerende wijziging beëindigd'
				: 'Afspraak teruggezet naar origineel';

	return { ok: true, message };
}
