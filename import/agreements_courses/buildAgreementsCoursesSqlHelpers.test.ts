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
	lessonFormId: '12121212-1212-1212-1212-121212121212',
	lessonFormOptionId: '34343434-3434-3434-3434-343434343434',
	lessonFormMaxParticipants: 1,
	classMinAge: null,
	classMaxAge: null,
	courseOid: 'course-oid',
	durationMinutes: 30,
	frequency: 'weekly',
	priceYouthCents: 7338,
	priceAdultCents: 7338,
	dayOfWeek: 2,
	startTime: '19:35:52',
	startDate: '2024-08-26',
	scheduleSlotDate: '2024-08-26',
	endDate: null,
	isActive: true,
	notes: 'AGR-1001\nDesc',
	signupSource: 'staff',
	synthesizeLessonFormOption: false,
	optionWarning: null,
	eventsMismatchWarning: null,
	scheduledClassId: '56565656-5656-5656-5656-565656565656',
	classSlotKey: 'solo|agreement-oid',
	phaseShiftDeviation: null,
};

const groupMemberA: AgreementCourseSqlRow = {
	...sampleRow,
	mongoOid: 'group-a',
	agreementId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
	studentUserId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
	lessonFormMaxParticipants: 8,
	courseOid: 'course-group',
	durationMinutes: 60,
	startTime: '19:00:00',
	priceYouthCents: 2000,
	priceAdultCents: 2000,
	notes: null,
	scheduledClassId: 'gggggggg-gggg-gggg-gggg-gggggggggggg',
	classSlotKey: 'group|slot',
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

	it('emits scheduled_classes then lesson_agreements without legacy columns', () => {
		const sql = buildAgreementsCoursesSql([sampleRow]);
		expect(sql).toContain('INSERT INTO public.scheduled_classes');
		expect(sql).toContain('INSERT INTO public.lesson_agreements');
		expect(sql).toContain('scheduled_class_id');
		expect(sql).toContain('lesson_form_option_id');
		expect(sql).toContain('price_youth_cents');
		expect(sql).toContain('price_adult_cents');
		expect(sql).toContain("'active'::public.class_status");
		expect(sql).toContain(
			'WHERE NOT EXISTS (SELECT 1 FROM public.lesson_agreements WHERE lesson_agreements.id = v.id)',
		);
		expect(sql.slice(sql.indexOf('INSERT INTO public.lesson_agreements'))).not.toContain(
			'INSERT INTO public.scheduled_classes',
		);
		expect(sql).toContain('INSERT INTO public.scheduled_classes');
		expect(sql).not.toContain('lesson_type_options');
		expect(sql).not.toContain('lesson_groups');
		expect(sql).not.toContain('duo_pair_id');
		expect(sql).not.toContain('price_per_lesson');
		expect(sql).not.toContain('teacher_user_id,\n    lesson_type_id');
		expect(sql).toContain('NULL::date');
		expect(sql).not.toContain('UPDATE public.lesson_agreements AS la');
	});

	it('emits an idempotent spanning agenda_event_deviations insert for a phase shift', () => {
		const sql = buildAgreementsCoursesSql([
			{
				...sampleRow,
				phaseShiftDeviation: {
					sourceType: 'scheduled_class',
					sourceId: sampleRow.scheduledClassId ?? '',
					originalDate: '2026-10-21',
					actualDate: '2026-10-28',
					startTime: '14:00:00',
				},
			},
		]);

		expect(sql).toContain('INSERT INTO public.agenda_event_deviations');
		expect(sql).toContain("'scheduled_class'::public.agenda_event_source_type");
		expect(sql).toContain('spans_future_occurrences');
		expect(sql).toContain("'2026-10-21'::date");
		expect(sql).toContain("'2026-10-28'::date");
		expect(sql.slice(sql.indexOf('INSERT INTO public.agenda_event_deviations'))).not.toContain(
			'INSERT INTO public.lesson_agreements',
		);
		expect(sql).toContain('INSERT INTO public.lesson_agreements');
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
		expect(sql).toContain("'2025-01-01'::date");
	});

	it('emits synthesized lesson_form_options before classes when needed', () => {
		const sql = buildAgreementsCoursesSql([
			{
				...sampleRow,
				durationMinutes: 45,
				frequency: 'biweekly',
				priceYouthCents: 1634,
				priceAdultCents: 1634,
				synthesizeLessonFormOption: true,
				optionWarning: 'synth',
			},
			{
				...sampleRow,
				mongoOid: 'agreement-oid-2',
				agreementId: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
				durationMinutes: 45,
				frequency: 'biweekly',
				priceYouthCents: 1634,
				priceAdultCents: 1634,
				synthesizeLessonFormOption: true,
				optionWarning: 'synth',
			},
		]);

		expect(sql).toContain('INSERT INTO public.lesson_form_options');
		expect(sql).toContain('1634');
		expect(sql.slice(sql.indexOf('INSERT INTO public.scheduled_classes'))).not.toContain(
			'INSERT INTO public.lesson_form_options',
		);
		expect(sql).toContain('INSERT INTO public.lesson_form_options');
	});

	it('emits one scheduled class for shared group slots', () => {
		const sql = buildAgreementsCoursesSql([groupMemberA, groupMemberB]);
		expect(sql).toContain('INSERT INTO public.scheduled_classes');
		expect(sql).toContain("'gggggggg-gggg-gggg-gggg-gggggggggggg'::uuid");
		expect(sql).not.toContain('INSERT INTO public.lesson_groups');
		expect(sql).not.toContain('INSERT INTO public.agenda_events');
		const classSection = sql.slice(
			sql.indexOf('INSERT INTO public.scheduled_classes'),
			sql.indexOf('INSERT INTO public.lesson_agreements'),
		);
		expect(classSection.split("'gggggggg-gggg-gggg-gggg-gggggggggggg'::uuid")).toHaveLength(2);
	});
});
