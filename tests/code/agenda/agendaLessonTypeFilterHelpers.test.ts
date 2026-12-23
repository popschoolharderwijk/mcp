import { describe, expect, it } from 'bun:test';
import type { CalendarEvent } from '../../../src/components/agenda/types';
import {
	collectAgendaLessonTypeFilterOptions,
	filterAgendaEventsByLessonTypeSelection,
	resolveAgendaLessonTypeFilterSelection,
} from '../../../src/lib/agenda/agendaLessonTypeFilterHelpers';
import type { ScheduledClassInfo } from '../../../src/lib/agenda/enrichAgendaEventContext';
import type { AgendaLessonAgreement } from '../../../src/types/lesson-agreements';

function mockAgreement(overrides: {
	id?: string;
	lesson_type_id: string;
	name: string;
	icon?: string;
	color?: string;
}): AgendaLessonAgreement {
	return {
		id: overrides.id ?? `agr-${overrides.lesson_type_id}`,
		day_of_week: 1,
		start_time: '14:00',
		start_date: '2026-01-01',
		end_date: null,
		is_active: true,
		student_user_id: 'stu-1',
		lesson_type_id: overrides.lesson_type_id,
		duration_minutes: 30,
		frequency: 'weekly',
		scheduled_class_id: 'cls-1',
		lesson_form_option_id: 'opt-1',
		teacher_user_id: 'tea-1',
		price_youth_cents: 2500,
		price_adult_cents: 3000,
		notes: null,
		profiles: { first_name: 'Jan', last_name: 'Jansen', email: 'jan@example.com' },
		lesson_types: {
			id: overrides.lesson_type_id,
			name: overrides.name,
			icon: overrides.icon ?? '',
			color: overrides.color ?? '',
		},
	};
}

function mockScheduledClass(overrides: {
	id: string;
	lessonTypeId: string | null;
	lessonTypeName: string | null;
	name?: string;
}): ScheduledClassInfo {
	return {
		id: overrides.id,
		name: overrides.name ?? 'Klas',
		lessonTypeId: overrides.lessonTypeId,
		lessonTypeName: overrides.lessonTypeName,
		lessonTypeIcon: null,
		lessonTypeColor: null,
		teacherUserId: 'tea-1',
		memberUserIds: [],
		notes: null,
		maxParticipants: 8,
	};
}

function mockEvent(
	overrides: {
		lessonTypeId?: string | null;
		isLesson?: boolean;
		title?: string;
		sourceType?: CalendarEvent['resource']['sourceType'];
	} = {},
): CalendarEvent {
	return {
		title: overrides.title ?? 'Afspraak',
		start: new Date('2026-02-17T14:00:00'),
		end: new Date('2026-02-17T15:00:00'),
		resource: {
			type: 'agenda',
			agreementId: 'cls-1',
			eventId: 'event-1',
			studentName: 'Anna',
			lessonTypeName: overrides.title ?? 'Afspraak',
			lessonTypeColor: null,
			lessonTypeIcon: null,
			lessonTypeId: overrides.lessonTypeId,
			isDeviation: false,
			isCancelled: false,
			isGroupLesson: false,
			isLesson: overrides.isLesson ?? false,
			sourceType: overrides.sourceType,
		},
	};
}

describe('collectAgendaLessonTypeFilterOptions', () => {
	it('returns unique lesson types from agreements and scheduled classes sorted by name', () => {
		const options = collectAgendaLessonTypeFilterOptions(
			[
				mockAgreement({ lesson_type_id: 'lt-drums', name: 'Drumles', icon: 'drums', color: '#111' }),
				mockAgreement({
					id: 'agr-2',
					lesson_type_id: 'lt-drums',
					name: 'Drumles',
					icon: 'drums',
					color: '#111',
				}),
				mockAgreement({ lesson_type_id: 'lt-guitar', name: 'Gitaarles' }),
			],
			[
				mockScheduledClass({ id: 'cls-band', lessonTypeId: 'lt-band', lessonTypeName: 'Bandcoaching' }),
				mockScheduledClass({ id: 'cls-drums', lessonTypeId: 'lt-drums', lessonTypeName: 'Drumles' }),
			],
		);

		expect(options).toEqual([
			{ id: 'lt-band', name: 'Bandcoaching', icon: null, color: null, offerings: [] },
			{ id: 'lt-drums', name: 'Drumles', icon: 'drums', color: '#111', offerings: [] },
			{ id: 'lt-guitar', name: 'Gitaarles', icon: '', color: '', offerings: [] },
		]);
	});

	it('adds unique offerings from scheduled classes under the matching lesson type', () => {
		const options = collectAgendaLessonTypeFilterOptions(
			[],
			[
				{
					...mockScheduledClass({ id: 'cls-duo', lessonTypeId: 'lt-guitar', lessonTypeName: 'Gitaar' }),
					lessonFormId: 'off-duo',
					lessonFormName: 'Duo',
				},
				{
					...mockScheduledClass({ id: 'cls-solo', lessonTypeId: 'lt-guitar', lessonTypeName: 'Gitaar' }),
					lessonFormId: 'off-solo',
					lessonFormName: 'Privé',
				},
			],
		);
		expect(options).toEqual([
			{
				id: 'lt-guitar',
				name: 'Gitaar',
				icon: null,
				color: null,
				offerings: [
					{ id: 'off-duo', name: 'Duo' },
					{ id: 'off-solo', name: 'Privé' },
				],
			},
		]);
	});

	it('skips scheduled classes without a lesson type id and uses class name as fallback label', () => {
		const options = collectAgendaLessonTypeFilterOptions(
			[],
			[
				mockScheduledClass({ id: 'cls-skip', lessonTypeId: null, lessonTypeName: 'Negeer' }),
				mockScheduledClass({
					id: 'cls-choir',
					lessonTypeId: 'lt-choir',
					lessonTypeName: null,
					name: 'Koor A',
				}),
			],
		);

		expect(options).toEqual([{ id: 'lt-choir', name: 'Koor A', icon: null, color: null, offerings: [] }]);
	});
});

describe('filterAgendaEventsByLessonTypeSelection', () => {
	it('keeps only non-lesson events when selection is non-lessons', () => {
		const drums = mockEvent({ lessonTypeId: 'lt-drums', isLesson: true, title: 'Drum' });
		const guitar = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, title: 'Gitaar' });
		const meeting = mockEvent({ title: 'Meeting' });
		const project = mockEvent({ lessonTypeId: null, isLesson: false, title: 'Project' });
		const result = filterAgendaEventsByLessonTypeSelection([drums, guitar, meeting, project], {
			kind: 'non-lessons',
		});
		expect(result).toEqual([meeting, project]);
	});

	it('keeps only trial lesson events when selection is trials', () => {
		const trial = mockEvent({
			title: 'Proefles Anna',
			isLesson: true,
			sourceType: 'trial_lesson',
			lessonTypeId: 'lt-guitar',
		});
		const lesson = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, sourceType: 'scheduled_class' });
		const meeting = mockEvent({ title: 'Meeting', sourceType: 'manual' });
		const result = filterAgendaEventsByLessonTypeSelection([trial, lesson, meeting], { kind: 'trials' });
		expect(result).toEqual([trial]);
	});

	it('keeps only events of the selected lesson type', () => {
		const drums = mockEvent({ lessonTypeId: 'lt-drums', isLesson: true, title: 'Drum' });
		const guitar = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, title: 'Gitaar' });
		const meeting = mockEvent({ title: 'Meeting' });
		const result = filterAgendaEventsByLessonTypeSelection([drums, guitar, meeting], {
			kind: 'lesson-type',
			lessonTypeId: 'lt-drums',
		});
		expect(result).toEqual([drums]);
	});

	it('keeps guitar events of every offering when the lesson type is selected', () => {
		const duo = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, title: 'Duo' });
		duo.resource.lessonFormId = 'off-duo';
		const solo = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, title: 'Solo' });
		solo.resource.lessonFormId = 'off-solo';
		const drums = mockEvent({ lessonTypeId: 'lt-drums', isLesson: true, title: 'Drum' });
		const result = filterAgendaEventsByLessonTypeSelection([duo, solo, drums], {
			kind: 'lesson-type',
			lessonTypeId: 'lt-guitar',
		});
		expect(result).toEqual([duo, solo]);
	});
});

describe('resolveAgendaLessonTypeFilterSelection', () => {
	it('falls back to all when the selected lesson type is gone', () => {
		const selection = resolveAgendaLessonTypeFilterSelection({ kind: 'lesson-type', lessonTypeId: 'lt-gone' }, [
			{ id: 'lt-drums', name: 'Drumles', icon: null, color: null, offerings: [] },
		]);
		expect(selection).toEqual({ kind: 'all' });
	});

	it('falls back to all when trials are selected but none remain', () => {
		expect(resolveAgendaLessonTypeFilterSelection({ kind: 'trials' }, [], false)).toEqual({ kind: 'all' });
	});

	it('falls back to all when the selected offering is gone', () => {
		expect(
			resolveAgendaLessonTypeFilterSelection({ kind: 'offering', lessonFormId: 'off-gone' }, [
				{
					id: 'lt-guitar',
					name: 'Gitaar',
					icon: null,
					color: null,
					offerings: [{ id: 'off-duo', name: 'Duo' }],
				},
			]),
		).toEqual({ kind: 'all' });
	});
});

describe('filterAgendaEventsByLessonTypeSelection offering', () => {
	it('keeps only events of the selected offering', () => {
		const duo = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, title: 'Duo' });
		duo.resource.lessonFormId = 'off-duo';
		const solo = mockEvent({ lessonTypeId: 'lt-guitar', isLesson: true, title: 'Solo' });
		solo.resource.lessonFormId = 'off-solo';
		const result = filterAgendaEventsByLessonTypeSelection([duo, solo], {
			kind: 'offering',
			lessonFormId: 'off-duo',
		});
		expect(result).toEqual([duo]);
	});
});
