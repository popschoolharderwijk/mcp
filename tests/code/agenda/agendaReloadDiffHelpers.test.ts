import { describe, expect, it } from 'bun:test';
import { countAgendaDataChanges } from '../../../src/lib/agenda/agendaReloadDiffHelpers';
import { createEmptyAgendaDataState } from '../../../src/lib/agenda/useAgendaDataHelpers';
import type { AgendaEventDeviationRow, AgendaEventRow } from '../../../src/types/agenda-events';

function event(id: string, updatedAt: string): AgendaEventRow {
	return {
		id,
		updated_at: updatedAt,
		title: 'Event',
		description: null,
		color: null,
		start_date: '2026-09-07',
		start_time: '10:00:00',
		end_date: '2026-09-07',
		end_time: '11:00:00',
		is_all_day: false,
		recurring: false,
		recurring_end_date: null,
		recurring_frequency: null,
		owner_user_id: 'user-1',
		source_type: 'manual',
		source_id: null,
		created_at: updatedAt,
		created_by: null,
		updated_by: null,
	};
}

function deviation(id: string, eventId: string, updatedAt: string): AgendaEventDeviationRow {
	return {
		id,
		event_id: eventId,
		original_date: '2026-09-07',
		original_start_time: '10:00:00',
		actual_date: '2026-09-07',
		actual_start_time: '10:00:00',
		spans_future_occurrences: false,
		spans_end_date: null,
		updated_at: updatedAt,
		title: null,
		description: null,
		color: null,
		is_cancelled: false,
		cancellation_type: null,
		needs_reschedule: false,
		cancelled_participant_ids: null,
		participant_ids: null,
		reason: null,
		created_at: updatedAt,
		created_by: null,
		updated_by: null,
	};
}

describe('countAgendaDataChanges', () => {
	it('counts added, updated, and removed events and deviations', () => {
		const prev = createEmptyAgendaDataState();
		prev.agendaEvents = [event('e-1', '2026-01-01T00:00:00Z'), event('e-2', '2026-01-01T00:00:00Z')];
		prev.deviations = [deviation('d-1', 'e-1', '2026-01-01T00:00:00Z')];
		prev.participantUserIdsByEventId = new Map([
			['e-1', ['user-1']],
			['e-2', ['user-1']],
		]);

		const next = createEmptyAgendaDataState();
		next.agendaEvents = [event('e-1', '2026-01-02T00:00:00Z'), event('e-3', '2026-01-02T00:00:00Z')];
		next.deviations = [deviation('d-1', 'e-1', '2026-01-02T00:00:00Z')];
		next.participantUserIdsByEventId = new Map([
			['e-1', ['user-1']],
			['e-3', ['user-1']],
		]);

		expect(countAgendaDataChanges(prev, next)).toEqual({
			added: 1,
			removed: 1,
			updated: 2,
		});
	});

	it('treats participant-only event changes as updates', () => {
		const prev = createEmptyAgendaDataState();
		prev.agendaEvents = [event('e-1', '2026-01-01T00:00:00Z')];
		prev.participantUserIdsByEventId = new Map([['e-1', ['user-1']]]);

		const next = createEmptyAgendaDataState();
		next.agendaEvents = [event('e-1', '2026-01-01T00:00:00Z')];
		next.participantUserIdsByEventId = new Map([['e-1', ['user-1', 'user-2']]]);

		expect(countAgendaDataChanges(prev, next)).toEqual({
			added: 0,
			removed: 0,
			updated: 1,
		});
	});
});
