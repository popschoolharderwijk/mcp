import { describe, expect, it } from 'bun:test';
import {
	resolveAgendaInitialFocus,
	resolveFocusedAgendaEventId,
} from '../../../src/components/agenda/useAgendaViewModel';
import type { AgendaEventRow } from '../../../src/types/agenda-events';

function mockEvent(
	overrides: Partial<AgendaEventRow> = {},
): Pick<AgendaEventRow, 'id' | 'source_type' | 'source_id' | 'start_date' | 'start_time'> {
	return {
		id: 'event-1',
		source_type: 'trial_lesson',
		source_id: 'trial-1',
		start_date: '2026-03-10',
		start_time: '10:00:00',
		...overrides,
	};
}

describe('resolveFocusedAgendaEventId', () => {
	it('prefers an explicit agenda event id', () => {
		expect(resolveFocusedAgendaEventId([mockEvent()], 'event-9', 'trial-1')).toBe('event-9');
	});

	it('resolves a trial id to the matching agenda event', () => {
		expect(resolveFocusedAgendaEventId([mockEvent({ id: 'event-2' })], null, 'trial-1')).toBe('event-2');
	});

	it('returns null when the trial id is unknown', () => {
		expect(resolveFocusedAgendaEventId([mockEvent()], null, 'trial-missing')).toBeNull();
	});
});

describe('resolveAgendaInitialFocus', () => {
	it('keeps caller-supplied date and scroll for a moved trial', () => {
		const initialDate = new Date(2026, 2, 17);
		const initialScrollToTime = new Date(2026, 2, 17, 14, 30, 0);
		const focus = resolveAgendaInitialFocus({
			initialDate,
			initialScrollToTime,
			initialEventId: 'event-1',
			agendaEvents: [mockEvent()],
		});

		expect(focus).toEqual({ eventId: 'event-1' });
	});

	it('falls back to agenda_events start when no initial date or scroll is supplied', () => {
		const focus = resolveAgendaInitialFocus({
			initialEventId: 'event-1',
			agendaEvents: [mockEvent({ start_date: '2026-03-10', start_time: '09:15:00' })],
		});

		expect(focus.eventId).toBe('event-1');
		expect(focus.currentDate?.getFullYear()).toBe(2026);
		expect(focus.currentDate?.getMonth()).toBe(2);
		expect(focus.currentDate?.getDate()).toBe(10);
		expect(focus.scrollToTime?.getHours()).toBe(9);
		expect(focus.scrollToTime?.getMinutes()).toBe(15);
	});

	it('resolves highlight via trial id without overwriting an initial scroll time', () => {
		const initialScrollToTime = new Date(2026, 2, 17, 7, 30, 0);
		const focus = resolveAgendaInitialFocus({
			initialScrollToTime,
			initialTrialId: 'trial-1',
			agendaEvents: [mockEvent({ id: 'event-3', start_date: '2026-03-01', start_time: '16:00:00' })],
		});

		expect(focus.eventId).toBe('event-3');
		expect(focus.scrollToTime).toBeUndefined();
		expect(focus.currentDate?.getDate()).toBe(1);
	});
});
