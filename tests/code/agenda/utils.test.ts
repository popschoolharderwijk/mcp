/**
 * Unit tests for agenda utils: date helpers, recurrence intervals,
 * profile formatting, tooltip generation, and event styling.
 * No database required; tests pure logic.
 */
import { describe, expect, it } from 'bun:test';
import { agendaMessages, getEventStyle } from '../../../src/components/agenda/agenda-calendar-config';
import type { CalendarEvent, CalendarEventResource } from '../../../src/components/agenda/types';
import { buildParticipantInfo } from '../../../src/lib/agenda/eventUtils';
import { buildTooltipText } from '../../../src/lib/agenda/tooltip';
import { formatDateToDb, getDateForDayOfWeek } from '../../../src/lib/date/date-format';
import { getDisplayName, getFirstName } from '../../../src/lib/display-name';
import { expectNonNull } from '../../utils';
import { getActualDateInOriginalWeek } from './date-helpers';

describe('agenda utils: getDateForDayOfWeek', () => {
	it('returns same day when reference is already that weekday', () => {
		const ref = new Date('2025-02-17T12:00:00'); // Monday
		const result = getDateForDayOfWeek(1, ref);
		expect(formatDateToDb(result)).toBe('2025-02-17');
	});

	it('returns next Monday when reference is Wednesday', () => {
		const ref = new Date('2025-02-19T12:00:00'); // Wed
		const result = getDateForDayOfWeek(1, ref); // Monday
		expect(formatDateToDb(result)).toBe('2025-02-17');
	});

	it('returns Thursday in same week when reference is Monday', () => {
		const ref = new Date('2025-02-17T12:00:00'); // Monday
		const result = getDateForDayOfWeek(4, ref); // Thursday
		expect(formatDateToDb(result)).toBe('2025-02-20');
	});
});

describe('agenda utils: getDisplayName', () => {
	it('returns full name when first and last name are present', () => {
		const profile = { first_name: 'Jan', last_name: 'Jansen', email: 'jan@example.com' };
		expect(getDisplayName(profile)).toBe('Jan Jansen');
	});

	it('returns first name only when last name is missing', () => {
		const profile = { first_name: 'Jan', last_name: null, email: 'jan@example.com' };
		expect(getDisplayName(profile)).toBe('Jan');
	});

	it('returns email when names are missing', () => {
		const profile = { first_name: null, last_name: null, email: 'jan@example.com' };
		expect(getDisplayName(profile)).toBe('jan@example.com');
	});

	it('returns email when names are empty strings', () => {
		const profile = { first_name: '', last_name: '', email: 'jan@example.com' };
		expect(getDisplayName(profile)).toBe('jan@example.com');
	});

	it('returns "Onbekend" when profile is null', () => {
		expect(getDisplayName(null)).toBe('Onbekend');
	});

	it('returns "Onbekend" when profile is undefined', () => {
		expect(getDisplayName(undefined)).toBe('Onbekend');
	});

	it('returns "Onbekend" when all fields are null', () => {
		const profile = { first_name: null, last_name: null, email: null };
		expect(getDisplayName(profile)).toBe('Onbekend');
	});
});

describe('agenda utils: getFirstName', () => {
	it('returns last name when first name is an empty string', () => {
		const profile = { first_name: '', last_name: 'Bakker', email: 'jan@example.com' };
		expect(getFirstName(profile)).toBe('Bakker');
	});

	it('returns email when both names are empty strings', () => {
		const profile = { first_name: '', last_name: '', email: 'jan@example.com' };
		expect(getFirstName(profile)).toBe('jan@example.com');
	});
});

describe('agenda utils: buildParticipantInfo', () => {
	it('returns User when profile has email', () => {
		const profile = {
			first_name: 'Jan',
			last_name: 'Jansen',
			email: 'jan@example.com',
			avatar_url: 'http://avatar.jpg',
		};
		const result = buildParticipantInfo(profile, 'user-123');
		expectNonNull(result);
		expect(result.user_id).toBe('user-123');
		expect(result.first_name).toBe('Jan');
		expect(result.last_name).toBe('Jansen');
		expect(result.email).toBe('jan@example.com');
		expect(result.avatar_url).toBe('http://avatar.jpg');
	});

	it('returns undefined when profile is null', () => {
		expect(buildParticipantInfo(null, 'user-123')).toBeUndefined();
	});

	it('returns undefined when profile has no email', () => {
		const profile = { first_name: 'Jan', last_name: 'Jansen', email: null };
		expect(buildParticipantInfo(profile, 'user-123')).toBeUndefined();
	});

	it('returns null avatar_url when not provided', () => {
		const profile = { first_name: 'Jan', last_name: 'Jansen', email: 'jan@example.com' };
		const result = buildParticipantInfo(profile, 'user-123');
		expectNonNull(result);
		expect(result.avatar_url).toBeNull();
	});
});

describe('agenda utils: getActualDateInOriginalWeek', () => {
	it('returns correct date for same weekday', () => {
		const result = getActualDateInOriginalWeek('2025-02-17', new Date('2025-02-24T12:00:00')); // Both Mondays
		expect(result).toBe('2025-02-17');
	});

	it('returns Thursday in original week when reference is Thursday', () => {
		const result = getActualDateInOriginalWeek('2025-02-17', new Date('2025-02-20T12:00:00')); // Thursday
		expect(result).toBe('2025-02-20');
	});
});

function mockCalendarEventResource(overrides: Partial<CalendarEventResource> = {}): CalendarEventResource {
	return {
		type: 'agreement',
		agreementId: 'cls-1',
		studentName: 'Jan Jansen',
		lessonTypeName: 'Piano',
		lessonTypeColor: '#10b981',
		lessonTypeIcon: 'piano',
		isDeviation: false,
		isCancelled: false,
		isGroupLesson: false,
		...overrides,
	};
}

function mockCalendarEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
	return {
		title: 'Piano - Jan Jansen',
		start: new Date('2025-02-17T14:00:00'),
		end: new Date('2025-02-17T14:30:00'),
		resource: mockCalendarEventResource(overrides.resource),
		...overrides,
	};
}

describe('agenda utils: buildTooltipText', () => {
	it('shows lesson type, teacher and student for a normal lesson', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				isLesson: true,
				teacherName: 'Docent Piet',
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toBe('Piano\nDocent: Docent Piet\nLeerling: Jan Jansen');
	});

	it('shows cancelled label for cancelled lesson', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				isCancelled: true,
				sourceType: 'scheduled_class',
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toContain('❌ Les vervallen');
	});

	it('shows cancelled label for cancelled manual event', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				isCancelled: true,
				sourceType: 'manual',
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toContain('❌ Afspraak vervallen');
	});

	it('shows deviation warning for moved event', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				isDeviation: true,
				hasTimeOrDateChange: true,
				originalDate: '2025-02-17',
				originalStartTime: '14:00',
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toContain('⚠ Gewijzigde afspraak');
		expect(tooltip).toContain('Origineel:');
	});

	it('shows reason when provided for deviation', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				isDeviation: true,
				hasTimeOrDateChange: true,
				originalDate: '2025-02-17',
				originalStartTime: '14:00',
				reason: 'Ziek',
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toContain('Reden: Ziek');
	});

	it('shows group lesson participants', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				isGroupLesson: true,
				maxParticipants: 8,
				studentCount: 3,
				studentName: 'Jan, Piet, Klaas',
				teacherName: 'Docent Piet',
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toContain('3 leerlingen:');
		expect(tooltip).toContain('Docent: Docent Piet');
		expect(tooltip).toContain('• Jan');
		expect(tooltip).toContain('• Piet');
		expect(tooltip).toContain('• Klaas');
	});

	it('shows multiple participants for manual event', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({
				type: 'agenda',
				participantCount: 2,
				participantNames: ['Jan Jansen', 'Piet Pietersen'],
			}),
		});
		const tooltip = buildTooltipText(event);
		expect(tooltip).toContain('2 deelnemers:');
		expect(tooltip).toContain('• Jan Jansen');
		expect(tooltip).toContain('• Piet Pietersen');
	});
});

describe('agenda-calendar-config: agendaMessages', () => {
	it('contains all required Dutch messages', () => {
		expect(agendaMessages.next).toBe('Volgende');
		expect(agendaMessages.previous).toBe('Vorige');
		expect(agendaMessages.today).toBe('Vandaag');
		expect(agendaMessages.month).toBe('Maand');
		expect(agendaMessages.week).toBe('Week');
		expect(agendaMessages.day).toBe('Dag');
		expect(agendaMessages.agenda).toBe('Agenda');
		expect(agendaMessages.date).toBe('Datum');
		expect(agendaMessages.time).toBe('Tijd');
		expect(agendaMessages.event).toBe('Afspraak');
		expect(agendaMessages.noEventsInRange).toBe('Geen afspraken in dit bereik');
	});

	it('showMore returns correct format', () => {
		expect(agendaMessages.showMore(5)).toBe('+5 meer');
		expect(agendaMessages.showMore(10)).toBe('+10 meer');
	});
});

describe('agenda-calendar-config: getEventStyle', () => {
	it('returns transparent style for agenda view', () => {
		const event = mockCalendarEvent();
		const style = getEventStyle(event, 'agenda');
		expect(style.style.backgroundColor).toBe('transparent');
		expect(style.style.opacity).toBe(1);
	});

	it('returns custom color when provided', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ color: '#ff0000' }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.backgroundColor).toBe('#ff0000');
	});

	it('returns lessonTypeColor when no custom color', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ color: null, lessonTypeColor: '#00ff00' }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.backgroundColor).toBe('#00ff00');
	});

	it('returns group lesson tokens for group lessons', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ isGroupLesson: true, color: null, lessonTypeColor: null }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.backgroundColor).toBe('hsl(var(--agenda-group))');
		expect(style.style.color).toBe('hsl(var(--agenda-group-foreground))');
		expect(style.style.borderColor).toBe('var(--agenda-group-border)');
	});

	it('returns manual agenda tokens for manual events', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ type: 'agenda', color: null, lessonTypeColor: null }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.backgroundColor).toBe('hsl(var(--agenda-manual))');
		expect(style.style.color).toBe('hsl(var(--agenda-manual-foreground))');
		expect(style.style.borderColor).toBe('var(--agenda-manual-border)');
	});

	it('returns lesson tokens for scheduled class lessons', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ type: 'agreement', color: null, lessonTypeColor: null }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.backgroundColor).toBe('hsl(var(--agenda-lesson))');
		expect(style.style.color).toBe('hsl(var(--agenda-lesson-foreground))');
		expect(style.style.borderColor).toBe('var(--agenda-lesson-border)');
	});

	it('returns reduced opacity for cancelled events', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ isCancelled: true }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.opacity).toBe(0.45);
	});

	it('returns reduced opacity for pending events', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ isPending: true }),
		});
		const style = getEventStyle(event, 'week');
		expect(style.style.opacity).toBe(0.5);
		expect(style.style.borderStyle).toBe('dashed');
	});

	it('returns solid border for normal events', () => {
		const event = mockCalendarEvent();
		const style = getEventStyle(event, 'week');
		expect(style.style.borderStyle).toBe('solid');
	});

	it('adds focus highlight class only for the matching event id', () => {
		const event = mockCalendarEvent({
			resource: mockCalendarEventResource({ eventId: 'evt-focus' }),
		});
		expect(getEventStyle(event, 'week', 'evt-focus').className).toBe('agenda-event-focus-highlight');
		expect(getEventStyle(event, 'week', 'evt-other').className).toBeUndefined();
		expect(getEventStyle(event, 'week').className).toBeUndefined();
	});
});
