import { describe, expect, it } from 'bun:test';
import { buildAgreementsCoursesSql } from './buildAgreementsCoursesSqlHelpers';
import type { AgreementCourseSqlRow } from './types';

const sampleRow: AgreementCourseSqlRow = {
	mongoOid: 'agreement-oid',
	agreementId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
	studentUserId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
	teacherUserId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
	studentMongoOid: 'student-oid',
	teacherMongoOid: 'teacher-oid',
	lessonTypeId: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
	courseOid: 'course-oid',
	courseName: null,
	durationMinutes: 30,
	frequency: 'weekly',
	pricePerLesson: 73.38,
	dayOfWeek: 2,
	startTime: '19:35:52',
	startDate: '2024-08-26',
	scheduleSlotDate: '2024-08-26',
	endDate: null,
	isActive: true,
	notes: 'AGR-1001\nDesc',
	signupSource: 'staff',
	duoPairId: null,
	isGroupLesson: false,
	synthesizeLessonTypeOption: false,
	optionWarning: null,
	eventsMismatchWarning: null,
	lessonGroupId: null,
	groupSlotKey: null,
	phaseShiftDeviation: null,
};

const groupMemberA: AgreementCourseSqlRow = {
	...sampleRow,
	mongoOid: 'group-a',
	agreementId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
	studentUserId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
	courseOid: 'course-group',
	courseName: 'Bandles',
	durationMinutes: 60,
	startTime: '19:00:00',
	pricePerLesson: 20,
	notes: null,
	isGroupLesson: true,
	lessonGroupId: 'gggggggg-gggg-gggg-gggg-gggggggggggg',
};

const groupMemberB: AgreementCourseSqlRow = {
	...groupMemberA,
	mongoOid: 'group-b',
	agreementId: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
	studentUserId: 'ffffffff-ffff-ffff-ffff-ffffffffffff',
};

describe('buildAgreementsCoursesSql', () => {
	it('returns a no-op script when there are no agreement rows', () => {
		expect(buildAgreementsCoursesSql([])).toBe('-- No agreements_courses to import\n');
	});

	it('emits an idempotent lesson_agreements insert without group or option synthesis', () => {
		const sql = buildAgreementsCoursesSql([sampleRow]);
		expect(sql).toContain('INSERT INTO public.lesson_agreements');
		expect(sql).toContain(
			'WHERE NOT EXISTS (SELECT 1 FROM public.lesson_agreements WHERE lesson_agreements.id = v.id)',
		);
		expect(sql).not.toContain('INSERT INTO public.lesson_type_options');
		expect(sql).not.toContain('INSERT INTO public.lesson_groups');
		expect(sql).not.toContain('INSERT INTO public.lesson_group_members');
		expect(sql).not.toContain('INSERT INTO public.agenda_events');
		expect(sql).not.toContain('INSERT INTO public.agenda_event_deviations');
		expect(sql).not.toContain('RAISE NOTICE');
		expect(sql).toContain('NULL::date');
		expect(sql).not.toContain('UPDATE public.lesson_agreements AS la');
	});

	it('emits an idempotent spanning agenda_event_deviations insert for a phase shift', () => {
		const sql = buildAgreementsCoursesSql([
			{
				...sampleRow,
				phaseShiftDeviation: {
					sourceType: 'lesson_agreement',
					sourceId: sampleRow.agreementId,
					originalDate: '2026-10-21',
					actualDate: '2026-10-28',
					startTime: '14:00:00',
				},
			},
		]);

		expect(sql).toContain('INSERT INTO public.agenda_event_deviations');
		expect(sql).toContain('spans_future_occurrences');
		expect(sql).toContain("'2026-10-21'::date");
		expect(sql).toContain("'2026-10-28'::date");
		expect(sql).toContain("'14:00:00'::time");
		expect(sql).toContain('ae.source_type = v.source_type');
		expect(sql).toContain('ae.source_id = v.source_id');
		expect(sql).toContain('SELECT 1 FROM public.agenda_event_deviations d');
		expect(sql.indexOf('INSERT INTO public.lesson_agreements')).toBeLessThan(
			sql.indexOf('INSERT INTO public.agenda_event_deviations'),
		);
	});

	it('dedupes identical phase-shift keys to a single deviation tuple', () => {
		const phaseShift = {
			sourceType: 'lesson_agreement' as const,
			sourceId: sampleRow.agreementId,
			originalDate: '2026-10-21',
			actualDate: '2026-10-28',
			startTime: '14:00:00',
		};
		const sql = buildAgreementsCoursesSql([
			{ ...sampleRow, phaseShiftDeviation: phaseShift },
			{
				...sampleRow,
				mongoOid: 'agreement-oid-2',
				agreementId: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
				phaseShiftDeviation: phaseShift,
			},
		]);
		const deviationsSection = sql.slice(sql.indexOf('INSERT INTO public.agenda_event_deviations'));
		expect(deviationsSection.split("'2026-10-21'::date")).toHaveLength(2);
	});

	it('emits duo_pair_id when the agreement is for a duo lesson type', () => {
		const sql = buildAgreementsCoursesSql([{ ...sampleRow, duoPairId: 'ffffffff-ffff-ffff-ffff-ffffffffffff' }]);
		expect(sql).toContain("'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid");
	});

	it('inserts open-ended then clamps end_date to commitment_end', () => {
		const sql = buildAgreementsCoursesSql([{ ...sampleRow, endDate: '2025-01-01' }]);
		const insertSection = sql.slice(
			sql.indexOf('INSERT INTO public.lesson_agreements'),
			sql.indexOf('UPDATE public.lesson_agreements'),
		);
		expect(insertSection).toContain('NULL::date');
		expect(insertSection).not.toContain("'2025-01-01'::date");
		expect(sql).toContain('UPDATE public.lesson_agreements AS la');
		expect(sql).toContain('v.desired_end_date < la.commitment_end');
		expect(sql).toContain('THEN la.commitment_end');
		expect(sql).toContain('ELSE v.desired_end_date');
		expect(sql).toContain("'2025-01-01'::date");
	});

	it('skips end_date clamp when no agreement requests an end_date', () => {
		const sql = buildAgreementsCoursesSql([sampleRow]);
		expect(sql).not.toContain('UPDATE public.lesson_agreements AS la');
		expect(sql).not.toContain('desired_end_date');
	});

	it('emits synthesized lesson_type_options before agreements when needed', () => {
		const sql = buildAgreementsCoursesSql([
			{
				...sampleRow,
				durationMinutes: 45,
				frequency: 'biweekly',
				pricePerLesson: 16.34,
				synthesizeLessonTypeOption: true,
				optionWarning: 'synth',
			},
			{
				...sampleRow,
				mongoOid: 'agreement-oid-2',
				agreementId: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
				durationMinutes: 45,
				frequency: 'biweekly',
				pricePerLesson: 16.34,
				synthesizeLessonTypeOption: true,
				optionWarning: 'synth',
			},
		]);

		expect(sql).toContain('INSERT INTO public.lesson_type_options');
		expect(sql).toContain('1634');
		expect(sql).toContain('price_per_lesson_youth_cents');
		expect(sql).toContain('price_per_lesson_adult_cents');
		expect(sql.indexOf('lesson_type_options')).toBeLessThan(sql.indexOf('lesson_agreements'));
		const optionsSection = sql.slice(0, sql.indexOf('INSERT INTO public.lesson_agreements'));
		expect(optionsSection.split("'dddddddd-dddd-dddd-dddd-dddddddddddd'::uuid")).toHaveLength(2);
	});

	it('emits one lesson_group, members, and a single lesson_group agenda event for shared slots', () => {
		const sql = buildAgreementsCoursesSql([groupMemberA, groupMemberB]);

		expect(sql).toContain('INSERT INTO public.lesson_groups');
		expect(sql).toContain('INSERT INTO public.lesson_group_members');
		expect(sql).toContain('INSERT INTO public.agenda_events');
		expect(sql).toContain("'Bandles dinsdag 19:00'");
		expect(sql).toContain("'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid");
		expect(sql).toContain("'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid");

		const agendaSection = sql.slice(sql.indexOf('INSERT INTO public.agenda_events'));
		expect(agendaSection).toContain("'2024-08-27'::date, '19:00:00'::time, '2024-08-27'::date, '20:00:00'::time");
		expect(agendaSection).toContain('SELECT 1 FROM public.agenda_events ae');

		expect(sql.indexOf('INSERT INTO public.lesson_groups')).toBeLessThan(
			sql.indexOf('INSERT INTO public.lesson_agreements'),
		);
		expect(sql.indexOf('INSERT INTO public.lesson_agreements')).toBeLessThan(
			sql.indexOf('INSERT INTO public.lesson_group_members'),
		);
		expect(sql.indexOf('INSERT INTO public.lesson_group_members')).toBeLessThan(
			sql.indexOf('INSERT INTO public.agenda_events'),
		);

		// VALUES + WHERE NOT EXISTS = one agenda event per group (not one per member)
		expect(sql.split("'lesson_group'::public.agenda_event_source_type")).toHaveLength(3);
	});

	it('emits next-day end_date when a group lesson crosses midnight', () => {
		const overnight: AgreementCourseSqlRow = {
			...groupMemberA,
			startTime: '23:57:12',
			durationMinutes: 30,
			dayOfWeek: 4,
			startDate: '2024-02-29',
			courseName: 'Laatbloeiers Gitaar 21+',
		};
		const sql = buildAgreementsCoursesSql([overnight]);
		const agendaSection = sql.slice(sql.indexOf('INSERT INTO public.agenda_events'));
		expect(agendaSection).toContain("'2024-02-29'::date, '23:57:12'::time, '2024-03-01'::date, '00:27:12'::time");
	});

	it('emits one lesson_group_members row when the same student has overlapping group agreements', () => {
		const duplicateMembership: AgreementCourseSqlRow = {
			...groupMemberA,
			mongoOid: 'group-a-renewal',
			agreementId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
			startDate: '2024-06-01',
			endDate: '2024-07-31',
		};
		const laterMembership: AgreementCourseSqlRow = {
			...groupMemberA,
			startDate: '2024-08-29',
			endDate: '2025-07-31',
		};
		const sql = buildAgreementsCoursesSql([duplicateMembership, laterMembership]);

		const membersSection = sql.slice(
			sql.indexOf('INSERT INTO public.lesson_group_members'),
			sql.indexOf('INSERT INTO public.agenda_events'),
		);
		expect(membersSection.split("'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid")).toHaveLength(2);
		expect(membersSection).toContain("'2024-06-01'::date");
		expect(membersSection).toContain("'2025-07-31'::date");
		expect(membersSection).not.toContain("'2024-07-31'::date");
		expect(membersSection).not.toContain("'2024-08-29'::date");
	});
});
