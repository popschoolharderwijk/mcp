import { supabase } from '@/integrations/supabase/client';
import {
	buildCancelledDeviationUpsert,
	getDeleteAgendaEventSuccessMessage,
	isDeleteAgendaEventFetchMissing,
	resolveDeleteAgendaEventPlan,
} from '@/lib/agenda/deleteAgendaEventHelpers';
import { cancelLinkedTrialLesson } from '@/lib/agenda/syncTrialLessonScheduleHelpers';
import type { DeleteScope } from '@/types/agenda-events';

export interface DeleteAgendaEventParams {
	eventId: string;
	scope: DeleteScope;
	occurrenceDate?: string;
	userId: string;
}

export type DeleteAgendaEventResult = { ok: true; message: string } | { ok: false; message: string };

async function cancelTrialLinkedToEvent(eventId: string): Promise<DeleteAgendaEventResult | null> {
	const { data, error } = await supabase
		.from('agenda_events')
		.select('source_type, source_id, start_time')
		.eq('id', eventId)
		.single();
	if (isDeleteAgendaEventFetchMissing(error, data)) {
		return { ok: false, message: 'Afspraak niet gevonden' };
	}
	const trialCancel = await cancelLinkedTrialLesson({
		sourceType: data.source_type,
		sourceId: data.source_id,
	});
	if (!trialCancel.handled) return null;
	if (trialCancel.error) return { ok: false, message: trialCancel.error };
	return { ok: true, message: 'Proefles geannuleerd' };
}

export async function deleteAgendaEvent(params: DeleteAgendaEventParams): Promise<DeleteAgendaEventResult> {
	const { eventId, scope, occurrenceDate } = params;
	const plan = resolveDeleteAgendaEventPlan(scope, occurrenceDate);

	if (plan.kind === 'all') {
		const trialResult = await cancelTrialLinkedToEvent(eventId);
		if (trialResult) return trialResult;
		const { error } = await supabase.from('agenda_events').delete().eq('id', eventId);
		if (error) return { ok: false, message: 'Afspraak verwijderen mislukt' };
		return { ok: true, message: getDeleteAgendaEventSuccessMessage(plan) };
	}

	if (plan.kind === 'single') {
		const trialResult = await cancelTrialLinkedToEvent(eventId);
		if (trialResult) return trialResult;
		const { data: eventData, error: fetchErr } = await supabase
			.from('agenda_events')
			.select('start_time')
			.eq('id', eventId)
			.single();
		if (isDeleteAgendaEventFetchMissing(fetchErr, eventData)) {
			return { ok: false, message: 'Afspraak niet gevonden' };
		}
		const { error } = await supabase
			.from('agenda_event_deviations')
			.upsert(buildCancelledDeviationUpsert(eventId, plan.occurrenceDate, eventData.start_time), {
				onConflict: 'event_id,original_date',
			});
		if (error) return { ok: false, message: 'Afspraak annuleren mislukt' };
		return { ok: true, message: getDeleteAgendaEventSuccessMessage(plan) };
	}

	if (plan.kind === 'thisAndFuture') {
		const { error } = await supabase
			.from('agenda_events')
			.update({ recurring_end_date: plan.recurringEndDate })
			.eq('id', eventId);
		if (error) return { ok: false, message: 'Afspraken verwijderen mislukt' };
		return { ok: true, message: getDeleteAgendaEventSuccessMessage(plan) };
	}

	return { ok: false, message: getDeleteAgendaEventSuccessMessage(plan) };
}
