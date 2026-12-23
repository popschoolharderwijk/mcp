import { TARGET_LESSON_TYPES } from '../shared/courseCatalogHelpers';
import { sqlBoolean, sqlInteger, sqlNumber, sqlString, sqlUuid } from '../shared/sqlEscapeHelpers';
import type { CourseSqlRow, LessonTypeFormLink } from './types';

function sqlAge(value: number | null): string {
	if (value == null) return 'NULL::numeric';
	return `${sqlNumber(value)}::numeric`;
}

function collectSubjectLinks(rows: CourseSqlRow[]): LessonTypeFormLink[] {
	const byKey = new Map<string, LessonTypeFormLink>();
	for (const row of rows) {
		for (const link of row.subjectLinks) {
			const key = `${link.lessonTypeName}\0${row.lessonFormName}`;
			const existing = byKey.get(key);
			if (existing == null) {
				byKey.set(key, { ...link });
				continue;
			}
			if (existing.costCenter == null && link.costCenter != null) {
				existing.costCenter = link.costCenter;
			}
		}
	}
	return [...byKey.values()];
}

function buildLessonTypesInsert(rows: CourseSqlRow[]): string {
	const idByName = new Map<string, string>();
	const costByName = new Map<string, string | null>();
	for (const link of collectSubjectLinks(rows)) {
		if (!idByName.has(link.lessonTypeName)) {
			idByName.set(link.lessonTypeName, link.lessonTypeId);
			costByName.set(link.lessonTypeName, link.costCenter);
		} else if (costByName.get(link.lessonTypeName) == null && link.costCenter != null) {
			costByName.set(link.lessonTypeName, link.costCenter);
		}
	}

	const tuples = TARGET_LESSON_TYPES.map((lessonType) => {
		const id = idByName.get(lessonType.name);
		const idSql = id != null ? sqlUuid(id) : 'gen_random_uuid()';
		return `  (${idSql}, ${sqlString(lessonType.name)}, ${sqlString(lessonType.description)}, ${sqlString(lessonType.icon)}, ${sqlString(lessonType.color)}, ${sqlString(costByName.get(lessonType.name) ?? null)}, ${sqlBoolean(true)})`;
	}).join(',\n');

	return `  -- Lesson types (17-subject catalog)
  INSERT INTO public.lesson_types (id, name, description, icon, color, cost_center, is_active)
  SELECT v.id, v.name, v.description, v.icon, v.color, v.cost_center, v.is_active
  FROM (VALUES
${tuples}
  ) AS v(id, name, description, icon, color, cost_center, is_active)
  WHERE NOT EXISTS (SELECT 1 FROM public.lesson_types WHERE lesson_types.name = v.name);
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'public.lesson_types: % row(s) inserted (existing skipped)', n;
`;
}

function buildLessonFormsInsert(rows: CourseSqlRow[]): string {
	if (rows.length === 0) {
		return `  RAISE NOTICE 'public.lesson_forms: 0 row(s) inserted (nothing to import)';
`;
	}

	const tuples = rows
		.map((row) => {
			const series = row.seriesLessonCount == null ? 'NULL::integer' : sqlInteger(row.seriesLessonCount);
			return `  (${sqlUuid(row.lessonFormId)}, ${sqlString(row.lessonFormName)}, '${row.paymentMode}'::public.lesson_form_payment_mode, ${sqlInteger(row.minParticipants)}, ${sqlInteger(row.maxParticipants)}, '${row.eventMode}'::public.lesson_form_event_mode, ${series}, '${row.emptyClassPolicy}'::public.empty_class_policy, '${row.signupPolicy}'::public.lesson_form_signup_policy, ${sqlAge(row.minAge)}, ${sqlAge(row.maxAge)}, ${sqlBoolean(true)})`;
		})
		.join(',\n');

	return `  -- School-wide lesson forms (unique name)
  INSERT INTO public.lesson_forms (
    id, name, payment_mode, min_participants, max_participants,
    event_mode, series_lesson_count, empty_class_policy, signup_policy, min_age, max_age, is_active
  )
  SELECT v.id, v.name, v.payment_mode, v.min_participants, v.max_participants,
    v.event_mode, v.series_lesson_count, v.empty_class_policy, v.signup_policy, v.min_age, v.max_age, v.is_active
  FROM (VALUES
${tuples}
  ) AS v(id, name, payment_mode, min_participants, max_participants, event_mode, series_lesson_count, empty_class_policy, signup_policy, min_age, max_age, is_active)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.lesson_forms lf
    WHERE lf.name = v.name
  );
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'public.lesson_forms: % row(s) inserted (existing skipped)', n;
`;
}

function buildLessonTypeLessonFormsInsert(rows: CourseSqlRow[]): string {
	const tuples: string[] = [];
	const seen = new Set<string>();
	for (const row of rows) {
		for (const link of row.subjectLinks) {
			const key = `${link.lessonTypeName}\0${row.lessonFormName}`;
			if (seen.has(key)) continue;
			seen.add(key);
			tuples.push(`  (${sqlString(link.lessonTypeName)}, ${sqlString(row.lessonFormName)})`);
		}
	}

	if (tuples.length === 0) {
		return `  RAISE NOTICE 'public.lesson_type_lesson_forms: 0 row(s) inserted (nothing to import)';
`;
	}

	return `  -- Subject opt-in links for school-wide lesson forms
  INSERT INTO public.lesson_type_lesson_forms (lesson_type_id, lesson_form_id, is_active)
  SELECT lt.id, lf.id, true
  FROM (VALUES
${tuples.join(',\n')}
  ) AS v(lesson_type_name, lesson_form_name)
  INNER JOIN public.lesson_types lt ON lt.name = v.lesson_type_name
  INNER JOIN public.lesson_forms lf ON lf.name = v.lesson_form_name
  WHERE NOT EXISTS (
    SELECT 1 FROM public.lesson_type_lesson_forms ltlf
    WHERE ltlf.lesson_type_id = lt.id AND ltlf.lesson_form_id = lf.id
  );
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'public.lesson_type_lesson_forms: % row(s) inserted (existing skipped)', n;
`;
}

function buildLessonFormOptionsInsert(rows: CourseSqlRow[]): string {
	const optionTuples: string[] = [];
	for (const row of rows) {
		for (const opt of row.options) {
			optionTuples.push(
				`  (${sqlUuid(opt.optionId)}, ${sqlString(row.lessonFormName)}, ${sqlInteger(opt.durationMinutes)}, '${opt.frequency}'::public.lesson_frequency, ${sqlInteger(opt.priceYouthCents)}, ${sqlInteger(opt.priceAdultCents)})`,
			);
		}
	}

	if (optionTuples.length === 0) {
		return `  RAISE NOTICE 'public.lesson_form_options: 0 row(s) inserted (nothing to import)';
`;
	}

	const valuesSql = optionTuples.join(',\n');
	return `  -- Lesson form options (duration/frequency/youth/adult cents per school-wide form)
  INSERT INTO public.lesson_form_options (
    id, lesson_form_id, duration_minutes, frequency, price_youth_cents, price_adult_cents
  )
  SELECT v.id, lf.id, v.duration_minutes, v.frequency, v.price_youth_cents, v.price_adult_cents
  FROM (VALUES
${valuesSql}
  ) AS v(id, lesson_form_name, duration_minutes, frequency, price_youth_cents, price_adult_cents)
  INNER JOIN public.lesson_forms lf ON lf.name = v.lesson_form_name
  WHERE NOT EXISTS (
    SELECT 1 FROM public.lesson_form_options oo
    WHERE oo.lesson_form_id = lf.id
      AND oo.duration_minutes = v.duration_minutes
      AND oo.frequency = v.frequency
  );
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'public.lesson_form_options: % row(s) inserted (existing skipped)', n;
`;
}

/** Build idempotent SQL for the 17 lesson types, school-wide forms, subject links, and form options. */
export function buildCoursesSql(rows: CourseSqlRow[]): string {
	if (rows.length === 0) {
		return '-- No courses to import\n';
	}

	return `-- Generated by import/courses — apply manually to the target database.
DO $$
DECLARE
  n integer;
BEGIN
${buildLessonTypesInsert(rows)}
${buildLessonFormsInsert(rows)}
${buildLessonTypeLessonFormsInsert(rows)}
${buildLessonFormOptionsInsert(rows)}END $$;
`;
}
