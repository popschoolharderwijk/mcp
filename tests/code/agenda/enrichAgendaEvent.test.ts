import { describe, expect, it } from 'bun:test';
import type { CalendarEvent } from '../../../src/components/agenda/types';
import { enrichAgendaEvent } from '../../../src/lib/agenda/enrichAgendaEvent';
import type { EnrichAgendaEventContext } from '../../../src/lib/agenda/enrichAgendaEventContext';
import type { AgendaEventDeviationRow } from '../../../src/types/agenda-events';
import type { ProjectInfo } from '../../../src/types/projects';
import type { User } from '../../../src/types/users';

function mockEvent(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
	return {
		title: 'Afspraak',
		start: new Date('2026-09-07T14:00:00'),
		end: new Date('2026-09-07T15:00:00'),
		resource: {
			type: 'agenda',
			agreementId: 'source-1',
			eventId: 'event-1',
			studentName: 'Onbekend',
			lessonTypeName: 'Onbekend',
			lessonTypeColor: null,
			lessonTypeIcon: null,
			isDeviation: false,
			isCancelled: false,
			isGroupLesson: false,
			sourceType: 'manual',
		},
		...overrides,
	};
}

function emptyContext(overrides: Partial<EnrichAgendaEventContext> = {}): EnrichAgendaEventContext {
	return {
		participantCountByEventId: new Map(),
		participantNamesByEventId: new Map(),
		participantUserIdsByEventId: new Map(),
		participantCountByDeviationId: new Map(),
		participantNamesByDeviationId: new Map(),
		projectsMap: new Map(),
		scheduledClassesMap: new Map(),
		trialsMap: new Map(),
		agreementsMap: new Map(),
		deviationsByEventId: new Map(),
		profileMap: new Map(),
		viewerUserId: undefined,
		...overrides,
	};
}

const studentProfile: User = {
	user_id: 'stu-1',
	first_name: 'Jan',
	last_name: 'Jansen',
	email: 'jan@example.com',
	avatar_url: null,
	phone_number: null,
};

const teacherProfile: User = {
	user_id: 'tea-1',
	first_name: 'Piet',
	last_name: 'Docent',
	email: 'piet@example.com',
	avatar_url: null,
	phone_number: null,
};

describe('enrichAgendaEvent', () => {
	it('adds participant count and names from the event map', () => {
		const ctx = emptyContext({
			participantCountByEventId: new Map([['event-1', 3]]),
			participantNamesByEventId: new Map([['event-1', ['Jan', 'Piet', 'Kees']]]),
		});
		const result = enrichAgendaEvent(mockEvent(), ctx);
		expect(result.resource.participantCount).toBe(3);
		expect(result.resource.participantNames).toEqual(['Jan', 'Piet', 'Kees']);
	});

	it('prefers deviation participant data when a deviation id is present', () => {
		const ctx = emptyContext({
			participantCountByDeviationId: new Map([['dev-1', 2]]),
			participantNamesByDeviationId: new Map([['dev-1', ['Anna', 'Bo']]]),
		});
		const result = enrichAgendaEvent(
			mockEvent({ resource: { ...mockEvent().resource, deviationId: 'dev-1' } }),
			ctx,
		);
		expect(result.resource.participantCount).toBe(2);
		expect(result.resource.participantNames).toEqual(['Anna', 'Bo']);
	});

	it('enriches project events with project metadata', () => {
		const project: ProjectInfo = { id: 'proj-1', name: 'Eindexamen' };
		const ctx = emptyContext({ projectsMap: new Map([['proj-1', project]]) });
		const result = enrichAgendaEvent(
			mockEvent({
				title: 'Repetitie',
				resource: {
					...mockEvent().resource,
					sourceType: 'project',
					agreementId: 'proj-1',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Eindexamen - Repetitie');
		expect(result.resource.projectName).toBe('Eindexamen');
		expect(result.resource.studentName).toBe('Eindexamen');
	});

	it('uses only the project name when the appointment title is blank', () => {
		const project: ProjectInfo = { id: 'proj-1', name: 'Eindexamen' };
		const ctx = emptyContext({ projectsMap: new Map([['proj-1', project]]) });
		const result = enrichAgendaEvent(
			mockEvent({
				title: '   ',
				resource: {
					...mockEvent().resource,
					sourceType: 'project',
					agreementId: 'proj-1',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Eindexamen');
	});

	it('enriches group scheduled class events with member names and counts', () => {
		const ctx = emptyContext({
			scheduledClassesMap: new Map([
				[
					'group-1',
					{
						id: 'group-1',
						name: 'Groep A',
						lessonTypeId: 'lt-zang',
						lessonTypeName: 'Zang',
						lessonTypeIcon: 'mic',
						lessonTypeColor: '#123456',
						teacherUserId: 'tea-1',
						memberUserIds: ['stu-1', 'stu-2'],
						notes: null,
						maxParticipants: 8,
					},
				],
			]),
			profileMap: new Map([
				['stu-1', studentProfile],
				[
					'stu-2',
					{
						user_id: 'stu-2',
						first_name: 'Anna',
						last_name: 'Bakker',
						email: 'anna@example.com',
						avatar_url: null,
						phone_number: null,
					},
				],
			]),
		});
		const result = enrichAgendaEvent(
			mockEvent({
				resource: {
					...mockEvent().resource,
					sourceType: 'scheduled_class',
					agreementId: 'group-1',
					color: '#abcdef',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Groep A (2)');
		expect(result.resource.isGroupLesson).toBe(true);
		expect(result.resource.studentName).toBe('Jan Jansen, Anna Bakker');
		expect(result.resource.lessonTypeColor).toBe('#abcdef');
	});

	it('adds cancelled participant ids from deviations for group scheduled classes', () => {
		const deviation: AgendaEventDeviationRow = {
			id: 'dev-1',
			event_id: 'event-1',
			original_date: '2026-09-07',
			original_start_time: '14:00:00',
			actual_date: '2026-09-07',
			actual_start_time: '14:00:00',
			is_cancelled: false,
			needs_reschedule: false,
			title: null,
			description: null,
			color: null,
			spans_future_occurrences: false,
			spans_end_date: null,
			cancellation_type: null,
			cancelled_participant_ids: ['stu-2'],
			participant_ids: null,
			reason: null,
			created_at: '2026-01-01T00:00:00Z',
			updated_at: '2026-01-01T00:00:00Z',
			created_by: null,
			updated_by: null,
		};
		const deviationsByEventId = new Map<string, Map<string, AgendaEventDeviationRow>>([
			['event-1', new Map([['2026-09-07', deviation]])],
		]);
		const ctx = emptyContext({
			scheduledClassesMap: new Map([
				[
					'group-1',
					{
						id: 'group-1',
						name: 'Groep A',
						lessonTypeId: 'lt-zang',
						lessonTypeName: 'Zang',
						lessonTypeIcon: 'mic',
						lessonTypeColor: '#123456',
						teacherUserId: 'tea-1',
						memberUserIds: ['stu-1'],
						notes: null,
						maxParticipants: 8,
					},
				],
			]),
			deviationsByEventId,
			profileMap: new Map([['stu-1', studentProfile]]),
		});
		const result = enrichAgendaEvent(
			mockEvent({
				resource: {
					...mockEvent().resource,
					sourceType: 'scheduled_class',
					agreementId: 'group-1',
					originalDate: '2026-09-07',
				},
			}),
			ctx,
		);
		expect(result.resource.cancelledParticipantIds).toEqual(['stu-2']);
	});

	it('enriches single-student scheduled class events', () => {
		const ctx = emptyContext({
			scheduledClassesMap: new Map([
				[
					'cls-1',
					{
						id: 'cls-1',
						name: 'Piano',
						lessonTypeId: 'lt-1',
						lessonTypeName: 'Piano',
						lessonTypeIcon: 'piano',
						lessonTypeColor: '#10b981',
						teacherUserId: 'tea-1',
						memberUserIds: ['stu-1'],
						notes: null,
						maxParticipants: 1,
					},
				],
			]),
			profileMap: new Map([
				['stu-1', studentProfile],
				['tea-1', teacherProfile],
			]),
			viewerUserId: 'tea-1',
		});
		const result = enrichAgendaEvent(
			mockEvent({
				resource: {
					...mockEvent().resource,
					sourceType: 'scheduled_class',
					agreementId: 'cls-1',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Jan Jansen');
		expect(result.resource.teacherName).toBe('Piet Docent');
		expect(result.resource.viewerIsTeacher).toBe(true);
		expect(result.resource.isDuoLesson).toBe(false);
		expect(result.resource.user?.user_id).toBe('stu-1');
	});

	it('enriches duo scheduled class events with both student names', () => {
		const duoStudent: User = {
			user_id: 'stu-2',
			first_name: 'Anna',
			last_name: 'Bakker',
			email: 'anna@example.com',
			avatar_url: null,
			phone_number: null,
		};
		const ctx = emptyContext({
			scheduledClassesMap: new Map([
				[
					'cls-1',
					{
						id: 'cls-1',
						name: 'Piano',
						lessonTypeId: 'lt-1',
						lessonTypeName: 'Piano',
						lessonTypeIcon: 'piano',
						lessonTypeColor: '#10b981',
						teacherUserId: 'tea-1',
						memberUserIds: ['stu-1', 'stu-2'],
						notes: null,
						maxParticipants: 2,
					},
				],
			]),
			profileMap: new Map([
				['stu-1', studentProfile],
				['stu-2', duoStudent],
				['tea-1', teacherProfile],
			]),
		});
		const result = enrichAgendaEvent(
			mockEvent({
				resource: {
					...mockEvent().resource,
					sourceType: 'scheduled_class',
					agreementId: 'cls-1',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Anna & Jan');
		expect(result.resource.isDuoLesson).toBe(true);
		expect(result.resource.users).toHaveLength(2);
	});

	it('shows the teacher name in the title when the viewer is the student', () => {
		const ctx = emptyContext({
			scheduledClassesMap: new Map([
				[
					'cls-1',
					{
						id: 'cls-1',
						name: 'Piano',
						lessonTypeId: 'lt-1',
						lessonTypeName: 'Piano',
						lessonTypeIcon: 'piano',
						lessonTypeColor: '#10b981',
						teacherUserId: 'tea-1',
						memberUserIds: ['stu-1'],
						notes: null,
						maxParticipants: 1,
					},
				],
			]),
			profileMap: new Map([
				['stu-1', studentProfile],
				['tea-1', teacherProfile],
			]),
			viewerUserId: 'stu-1',
		});
		const result = enrichAgendaEvent(
			mockEvent({
				resource: {
					...mockEvent().resource,
					sourceType: 'scheduled_class',
					agreementId: 'cls-1',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Piet Docent');
		expect(result.resource.viewerIsTeacher).toBe(false);
		expect(result.resource.studentName).toBe('Jan Jansen');
	});

	it('shows classmate names to a seated student when only their own agreement is visible', () => {
		const duoStudent: User = {
			user_id: 'stu-2',
			first_name: 'Anna',
			last_name: 'Bakker',
			email: '',
			avatar_url: null,
			phone_number: null,
		};
		const ctx = emptyContext({
			scheduledClassesMap: new Map([
				[
					'cls-1',
					{
						id: 'cls-1',
						name: 'Piano',
						lessonTypeId: 'lt-1',
						lessonTypeName: 'Piano',
						lessonTypeIcon: 'piano',
						lessonTypeColor: '#10b981',
						teacherUserId: 'tea-1',
						memberUserIds: ['stu-1', 'stu-2'],
						notes: null,
						maxParticipants: 2,
					},
				],
			]),
			agreementsMap: new Map([
				[
					'agr-1',
					{
						id: 'agr-1',
						student_user_id: 'stu-1',
						lesson_type_id: 'lt-1',
						scheduled_class_id: 'cls-1',
						lesson_form_option_id: 'opt-1',
						price_youth_cents: 2500,
						price_adult_cents: 3000,
						start_date: '2026-09-01',
						end_date: null,
						is_active: true,
						notes: null,
						day_of_week: 1,
						start_time: '14:00',
						duration_minutes: 60,
						frequency: 'weekly',
						teacher_user_id: 'tea-1',
						profiles: studentProfile,
						lesson_types: { id: 'lt-1', name: 'Piano', icon: 'piano', color: '#10b981' },
					},
				],
			]),
			profileMap: new Map([
				['stu-1', studentProfile],
				['stu-2', duoStudent],
				['tea-1', teacherProfile],
			]),
			viewerUserId: 'stu-1',
		});
		const result = enrichAgendaEvent(
			mockEvent({
				resource: {
					...mockEvent().resource,
					sourceType: 'scheduled_class',
					agreementId: 'cls-1',
				},
			}),
			ctx,
		);
		expect(result.title).toBe('Piet Docent');
		expect(result.resource.users).toHaveLength(2);
		expect(result.resource.studentName).toBe('Anna Bakker & Jan Jansen');
	});

	function trialLessonContext(overrides: Partial<EnrichAgendaEventContext> = {}): EnrichAgendaEventContext {
		return emptyContext({
			trialsMap: new Map([
				[
					'trial-1',
					{
						id: 'trial-1',
						studentUserId: 'stu-1',
						teacherUserId: 'tea-1',
						lessonTypeId: 'lt-1',
						lessonTypeName: 'Gitaarles',
						lessonTypeIcon: 'guitar',
						lessonTypeColor: '#336699',
					},
				],
			]),
			profileMap: new Map([
				['stu-1', studentProfile],
				['tea-1', teacherProfile],
			]),
			viewerUserId: 'tea-1',
			...overrides,
		});
	}

	function trialLessonEvent(resourceOverrides: Partial<CalendarEvent['resource']> = {}): CalendarEvent {
		return mockEvent({
			title: 'Proefles Gitaarles',
			resource: {
				...mockEvent().resource,
				sourceType: 'trial_lesson',
				agreementId: 'trial-1',
				color: null,
				...resourceOverrides,
			},
		});
	}

	it('replaces the stored trial title with the student display name for the teacher viewer', () => {
		const result = enrichAgendaEvent(trialLessonEvent(), trialLessonContext());
		expect(result.title).toBe('Jan Jansen');
		expect(result.resource.viewerIsTeacher).toBe(true);
	});

	it('uses Onbekend when the trial student profile is missing', () => {
		const result = enrichAgendaEvent(
			trialLessonEvent(),
			trialLessonContext({
				profileMap: new Map([['tea-1', teacherProfile]]),
			}),
		);
		expect(result.title).toBe('Onbekend');
	});

	it('prefers the event color over the trial lesson type color', () => {
		const result = enrichAgendaEvent(trialLessonEvent({ color: '#ff0000' }), trialLessonContext());
		expect(result.resource.lessonTypeColor).toBe('#ff0000');
	});

	it('marks the trial viewer as not the teacher when the viewer is the student', () => {
		const result = enrichAgendaEvent(trialLessonEvent(), trialLessonContext({ viewerUserId: 'stu-1' }));
		expect(result.resource.viewerIsTeacher).toBe(false);
	});

	it('returns the event unchanged when no enrichment source matches', () => {
		const event = mockEvent();
		const result = enrichAgendaEvent(event, emptyContext());
		expect(result.title).toBe('Afspraak');
		expect(result.resource.studentName).toBe('Onbekend');
	});
});
