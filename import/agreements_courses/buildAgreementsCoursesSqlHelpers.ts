import { lessonFormOptionMapKey } from '../shared/courseCatalogHelpers';
import type { MongoIdMap } from '../shared/idMapHelpers';
import { createEmptyIdMap, setMappedId } from '../shared/idMapHelpers';
import { sqlBoolean, sqlDate, sqlInteger, sqlNumber, sqlString, sqlTime, sqlUuid } from '../shared/sqlEscapeHelpers';
import {
	attachScheduledClassesToAgreementRows,
	type ImportScheduledClassRow,
	scheduledClassSlotKey,
} from './scheduledClassImportHelpers';
import type { AgreementCourseSqlRow, SchedulePhaseShiftDeviationSql } from './types';

function sqlAge(value: number | null): string {
	if (value == null) return 'NULL::numeric';
	return `${sqlNumber(value)}::numeric`;
}

function buildSynthesizedOptionsInsert(rows: AgreementCourseSqlRow[]): string {
	const seen = new Set<string>();
	const tuples: string[] = [];

	for (const row of rows) {
		if (!row.synthesizeLessonFormOption || row.lessonFormOptionId == null) continue;
		const key = `${row.lessonFormId}:${row.durationMinutes}:${row.frequency}`;
		if (seen.has(key)) continue;
		seen.add(key);
		tuples.push(
			`  (${sqlUuid(row.lessonFormOptionId)}, ${sqlUuid(row.lessonFormId)}, ${sqlInteger(row.durationMinutes)}, '${row.frequency}'::public.lesson_frequency, ${sqlInteger(row.priceYouthCents)}, ${sqlInteger(row.priceAdultCents)})`,
		);
	}

	if (tuples.length === 0) return '';

	return `  -- Synthesized lesson_form_options (agreement duration/freq missing from course frequency_mnd_prices)
  INSERT INTO public.lesson_form_options (
    id,
    lesson_form_id,
    duration_minutes,
    frequency,
    price_youth_cents,
    price_adult_cents
  )
  SELECT
    v.id,
    v.lesson_form_id,
    v.duration_minutes,
    v.frequency,
    v.price_youth_cents,
    v.price_adult_cents
  FROM (VALUES
${tuples.join(',\n')}
  ) AS v(id, lesson_form_id, duration_minutes, frequency, price_youth_cents, price_adult_cents)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.lesson_form_options oo
    WHERE oo.lesson_form_id = v.lesson_form_id
      AND oo.duration_minutes = v.duration_minutes
      AND oo.frequency = v.frequency
  );
`;
}

function buildScheduledClassesInsert(classes: ImportScheduledClassRow[]): string {
	if (classes.length === 0) return '';

	const tuples = classes
		.map(
			(cls) =>
				`  (${sqlUuid(cls.scheduledClassId)}, ${sqlUuid(cls.lessonTypeId)}, ${sqlUuid(cls.lessonFormId)}, ${sqlUuid(cls.lessonFormOptionId)}, ${sqlUuid(cls.teacherUserId)}, ${sqlInteger(cls.dayOfWeek)}, ${sqlTime(cls.startTime)}, ${sqlInteger(cls.durationMinutes)}, '${cls.frequency}'::public.lesson_frequency, ${sqlInteger(cls.priceYouthCents)}, ${sqlInteger(cls.priceAdultCents)}, ${sqlDate(cls.startDate)}, ${sqlDate(cls.endDate)}, 'active'::public.class_status, 'close'::public.empty_class_policy, 1, 1, ${sqlAge(cls.minAge)}, ${sqlAge(cls.maxAge)})`,
		)
		.join(',\n');

	return `  -- Scheduled classes (trigger overwrites duration/prices/capacity from the frozen lesson form option)
  INSERT INTO public.scheduled_classes (
    id,
    lesson_type_id,
    lesson_form_id,
    lesson_form_option_id,
    teacher_user_id,
    day_of_week,
    start_time,
    duration_minutes,
    frequency,
    price_youth_cents,
    price_adult_cents,
    start_date,
    end_date,
    class_status,
    empty_class_policy,
    min_participants,
    max_participants,
    min_age,
    max_age
  )
  SELECT
    v.id,
    v.lesson_type_id,
    v.lesson_form_id,
    COALESCE(oo.id, v.lesson_form_option_id),
    v.teacher_user_id,
    v.day_of_week,
    v.start_time,
    v.duration_minutes,
    v.frequency,
    v.price_youth_cents,
    v.price_adult_cents,
    v.start_date,
    v.end_date,
    v.class_status,
    v.empty_class_policy,
    v.min_participants,
    v.max_participants,
    v.min_age,
    v.max_age
  FROM (VALUES
${tuples}
  ) AS v(
    id,
    lesson_type_id,
    lesson_form_id,
    lesson_form_option_id,
    teacher_user_id,
    day_of_week,
    start_time,
    duration_minutes,
    frequency,
    price_youth_cents,
    price_adult_cents,
    start_date,
    end_date,
    class_status,
    empty_class_policy,
    min_participants,
    max_participants,
    min_age,
    max_age
  )
  LEFT JOIN public.lesson_form_options oo
    ON oo.lesson_form_id = v.lesson_form_id
   AND oo.duration_minutes = v.duration_minutes
   AND oo.frequency = v.frequency
  WHERE NOT EXISTS (SELECT 1 FROM public.scheduled_classes WHERE scheduled_classes.id = v.id);
`;
}

function buildLessonAgreementsInsert(rows: AgreementCourseSqlRow[]): string {
	const tuples = rows
		.map((row) => {
			const classId = row.scheduledClassId != null ? sqlUuid(row.scheduledClassId) : 'NULL::uuid';
			const optionId = row.lessonFormOptionId != null ? sqlUuid(row.lessonFormOptionId) : 'NULL::uuid';
			return `  (${sqlUuid(row.agreementId)}, ${sqlUuid(row.studentUserId)}, ${classId}, ${sqlUuid(row.lessonTypeId)}, ${optionId}, ${sqlInteger(row.priceYouthCents)}, ${sqlInteger(row.priceAdultCents)}, ${sqlDate(row.startDate)}, NULL::date, ${sqlBoolean(row.isActive)}, ${sqlString(row.notes)}, ${sqlString(row.signupSource)})`;
		})
		.join(',\n');

	const endDateTuples = rows
		.filter((row) => row.endDate != null)
		.map((row) => `  (${sqlUuid(row.agreementId)}, ${sqlDate(row.endDate)})`)
		.join(',\n');

	const endDateUpdate =
		endDateTuples.length === 0
			? ''
			: `  UPDATE public.lesson_agreements AS la
  SET end_date = CASE
        WHEN la.commitment_end IS NOT NULL AND v.desired_end_date < la.commitment_end THEN la.commitment_end
        ELSE v.desired_end_date
      END
  FROM (VALUES
${endDateTuples}
  ) AS v(id, desired_end_date)
  WHERE la.id = v.id;
`;

	return `  INSERT INTO public.lesson_agreements (
    id,
    student_user_id,
    scheduled_class_id,
    lesson_type_id,
    lesson_form_option_id,
    price_youth_cents,
    price_adult_cents,
    start_date,
    end_date,
    is_active,
    notes,
    signup_source
  )
  SELECT
    v.id,
    v.student_user_id,
    v.scheduled_class_id,
    v.lesson_type_id,
    v.lesson_form_option_id,
    v.price_youth_cents,
    v.price_adult_cents,
    v.start_date,
    v.end_date,
    v.is_active,
    v.notes,
    v.signup_source
  FROM (VALUES
${tuples}
  ) AS v(
    id,
    student_user_id,
    scheduled_class_id,
    lesson_type_id,
    lesson_form_option_id,
    price_youth_cents,
    price_adult_cents,
    start_date,
    end_date,
    is_active,
    notes,
    signup_source
  )
  WHERE NOT EXISTS (SELECT 1 FROM public.lesson_agreements WHERE lesson_agreements.id = v.id);
${endDateUpdate}`;
}

function buildPhaseShiftDeviationsInsert(deviations: SchedulePhaseShiftDeviationSql[]): string {
	if (deviations.length === 0) return '';

	const seen = new Set<string>();
	const tuples: string[] = [];
	for (const deviation of deviations) {
		const key = `${deviation.sourceType}|${deviation.sourceId}|${deviation.originalDate}`;
		if (seen.has(key)) continue;
		seen.add(key);
		tuples.push(
			`  ('${deviation.sourceType}'::public.agenda_event_source_type, ${sqlUuid(deviation.sourceId)}, ${sqlDate(deviation.originalDate)}, ${sqlTime(deviation.startTime)}, ${sqlDate(deviation.actualDate)}, ${sqlTime(deviation.startTime)})`,
		);
	}

	return `  INSERT INTO public.agenda_event_deviations (
    event_id,
    original_date,
    original_start_time,
    actual_date,
    actual_start_time,
    is_cancelled,
    spans_future_occurrences,
    spans_end_date,
    reason
  )
  SELECT
    ae.id,
    v.original_date,
    v.original_start_time,
    v.actual_date,
    v.actual_start_time,
    FALSE,
    TRUE,
    NULL::date,
    'import: schedule phase shift'
  FROM (VALUES
${tuples.join(',\n')}
  ) AS v(source_type, source_id, original_date, original_start_time, actual_date, actual_start_time)
  JOIN public.agenda_events ae
    ON ae.source_type = v.source_type
   AND ae.source_id = v.source_id
  WHERE NOT EXISTS (
    SELECT 1 FROM public.agenda_event_deviations d
    WHERE d.event_id = ae.id
      AND d.original_date = v.original_date
  );
`;
}

type AgreementsCoursesSqlInput = {
	rows: AgreementCourseSqlRow[];
	classes: ImportScheduledClassRow[];
};

function prepareAgreementsCoursesSqlInput(
	rows: AgreementCourseSqlRow[],
	idMap: MongoIdMap = createEmptyIdMap(),
	createId: () => string = () => crypto.randomUUID(),
): { input: AgreementsCoursesSqlInput; idMap: MongoIdMap } {
	const attached = attachScheduledClassesToAgreementRows(rows, idMap, createId);
	return {
		input: { rows: attached.rows, classes: attached.classes },
		idMap: attached.idMap,
	};
}

function idMapFromAssignedClasses(rows: AgreementCourseSqlRow[]): MongoIdMap {
	let idMap = createEmptyIdMap();
	for (const row of rows) {
		if (row.scheduledClassId == null) continue;
		const slotKey = row.classSlotKey ?? scheduledClassSlotKey(row);
		idMap = setMappedId(idMap, 'scheduled_class', slotKey, row.scheduledClassId);
		if (row.lessonFormOptionId != null) {
			idMap = setMappedId(
				idMap,
				'lesson_form_option',
				lessonFormOptionMapKey(row.courseOid, row.durationMinutes, row.frequency),
				row.lessonFormOptionId,
			);
		}
	}
	return idMap;
}

/** Build idempotent SQL for synthesized options + scheduled classes + agreements + phase-shift deviations. */
export function buildAgreementsCoursesSql(rows: AgreementCourseSqlRow[]): string {
	const { input } = prepareAgreementsCoursesSqlInput(rows, idMapFromAssignedClasses(rows));
	return buildAgreementsCoursesSqlFromInput(input);
}

function buildAgreementsCoursesSqlFromInput(input: AgreementsCoursesSqlInput): string {
	const { rows, classes } = input;
	if (rows.length === 0) {
		return '-- No agreements_courses to import\n';
	}

	const phaseShifts = rows
		.map((row) => row.phaseShiftDeviation)
		.filter((deviation): deviation is SchedulePhaseShiftDeviationSql => deviation != null);

	return `-- Generated by import/agreements_courses — apply manually to the target database.
DO $$
BEGIN
${buildSynthesizedOptionsInsert(rows)}${buildScheduledClassesInsert(classes)}${buildLessonAgreementsInsert(rows)}${buildPhaseShiftDeviationsInsert(phaseShifts)}END $$;
`;
}
