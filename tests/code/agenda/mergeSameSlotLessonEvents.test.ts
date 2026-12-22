import { describe, expect, it } from 'bun:test';
import type { CalendarEvent, MergedSlotMember } from '../../../src/components/agenda/types';
import {
	getRevertibleMergedSlotMembers,
	mergeSameSlotLessonEvents,
} from '../../../src/lib/agenda/mergeSameSlotLessonEvents';
import type { User } from '../../../src/types/users';

const start = new Date('2026-09-07T14:00:00');
const end = new Date('2026-09-07T14:30:00');

const anna: User = {
	user_id: 'stu-a',
	first_name: 'Anna',
	last_name: 'Bakker',
	email: 'anna@example.com',
	avatar_url: null,
	phone_number: null,
};

const bob: User = {
	user_id: 'stu-b',
	first_name: 'Bob',
	last_name: 'Jansen',
	email: 'bob@example.com',
	avatar_url: null,
	phone_number: null,
};

function lessonEvent(
	overrides: { title?: string; start?: Date; end?: Date; resource?: Partial<CalendarEvent['resource']> } = {},
): CalendarEvent {
	return {
		title: overrides.title ?? 'Anna Bakker',
		start: overrides.start ?? start,
		end: overrides.end ?? end,
		resource: {
			type: 'agenda',
			agreementId: 'cls-1',
			eventId: 'event-1',
			studentName: 'Anna Bakker',
			lessonTypeName: 'Drumles',
			lessonTypeColor: '#000',
			lessonTypeIcon: null,
			isDeviation: false,
			isCancelled: false,
			isGroupLesson: false,
			isLesson: true,
			sourceType: 'scheduled_class',
			teacherName: 'Piet Docent',
			teacherUserId: 'tea-1',
			viewerIsTeacher: true,
			user: anna,
			maxParticipants: 1,
			...overrides.resource,
		},
	};
}

describe('mergeSameSlotLessonEvents', () => {
	it('leaves a single lesson unchanged', () => {
		const events = [lessonEvent({})];
		expect(mergeSameSlotLessonEvents(events)).toEqual(events);
	});

	it('keeps two scheduled class events in the same slot as separate cards and sorts by start', () => {
		const later = lessonEvent({
			title: 'Bob Jansen',
			start: new Date('2026-09-07T15:00:00'),
			end: new Date('2026-09-07T15:30:00'),
			resource: {
				agreementId: 'cls-2',
				eventId: 'event-2',
				studentName: 'Bob Jansen',
				user: bob,
			},
		});
		const earlier = lessonEvent({
			title: 'Anna Bakker',
			resource: { agreementId: 'cls-1', eventId: 'event-1', studentName: 'Anna Bakker', user: anna },
		});

		const result = mergeSameSlotLessonEvents([later, earlier]);
		expect(result).toHaveLength(2);
		expect(result[0]?.resource.eventId).toBe('event-1');
		expect(result[1]?.resource.eventId).toBe('event-2');
		expect(result[0]?.title).toBe('Anna Bakker');
		expect(result[1]?.title).toBe('Bob Jansen');
		expect(result[0]?.resource.isSameSlotMerge).toBeUndefined();
		expect(result[1]?.resource.isSameSlotMerge).toBeUndefined();
	});

	it('does not collapse same-slot scheduled class cards into one multi-student lesson', () => {
		const events = [
			lessonEvent({
				title: 'Anna Bakker',
				resource: { agreementId: 'cls-1', eventId: 'event-1', studentName: 'Anna Bakker', user: anna },
			}),
			lessonEvent({
				title: 'Bob Jansen',
				resource: {
					agreementId: 'cls-2',
					eventId: 'event-2',
					studentName: 'Bob Jansen',
					user: bob,
				},
			}),
		];

		const result = mergeSameSlotLessonEvents(events);
		expect(result).toHaveLength(2);
		expect(result.map((event) => event.resource.eventId)).toEqual(['event-1', 'event-2']);
	});

	it('keeps a time-changed lesson as its own card so Terugzetten stays on that occurrence', () => {
		const events = [
			lessonEvent({
				title: 'Anna Bakker',
				resource: {
					agreementId: 'cls-1',
					eventId: 'event-anna',
					studentName: 'Anna Bakker',
					user: anna,
					isDeviation: false,
				},
			}),
			lessonEvent({
				title: 'Bob Jansen',
				resource: {
					agreementId: 'cls-2',
					eventId: 'event-bob',
					studentName: 'Bob Jansen',
					user: bob,
					isDeviation: true,
					hasTimeOrDateChange: true,
					deviationId: 'dev-bob',
					originalDate: '2026-09-07',
					originalStartTime: '15:00:00',
				},
			}),
		];

		const result = mergeSameSlotLessonEvents(events);
		expect(result).toHaveLength(2);
		expect(result[1]?.resource.eventId).toBe('event-bob');
		expect(result[1]?.resource.isDeviation).toBe(true);
		expect(result[1]?.resource.hasTimeOrDateChange).toBe(true);
		expect(result[1]?.resource.deviationId).toBe('dev-bob');
		expect(result[1]?.resource.mergedSlotMembers).toBeUndefined();
	});

	it('keeps manual events in the same slot as separate cards', () => {
		const events = [
			lessonEvent({}),
			lessonEvent({
				title: 'Afspraak',
				resource: {
					studentName: 'Afspraak',
					isLesson: false,
					sourceType: 'manual',
					eventId: 'event-manual',
				},
			}),
		];

		expect(mergeSameSlotLessonEvents(events)).toHaveLength(2);
	});
});

describe('getRevertibleMergedSlotMembers', () => {
	it('returns members that have a time or date deviation and restore identity', () => {
		const members: MergedSlotMember[] = [
			{ eventId: 'event-anna', originalDate: '2026-09-07', isDeviation: false },
			{
				eventId: 'event-bob',
				originalDate: '2026-09-07',
				isDeviation: true,
				hasTimeOrDateChange: true,
				deviationId: 'dev-bob',
			},
			{
				eventId: 'event-cara',
				originalDate: '2026-09-01',
				hasTimeOrDateChange: true,
			},
		];
		expect(getRevertibleMergedSlotMembers(members)).toEqual([members[1], members[2]]);
	});

	it('returns an empty list when members are missing', () => {
		expect(getRevertibleMergedSlotMembers(undefined)).toEqual([]);
		expect(getRevertibleMergedSlotMembers([])).toEqual([]);
	});
});
