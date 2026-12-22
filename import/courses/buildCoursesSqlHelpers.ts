import { TARGET_LESSON_TYPES } from '../shared/courseCatalogHelpers';
import { sqlBoolean, sqlInteger, sqlNumber, sqlString, sqlUuid } from '../shared/sqlEscapeHelpers';
import type { CourseSqlRow } from './types';

function sqlAge(value: number | null): string {
	if (value == null) return 'NULL::numeric';
	return `${sqlNumber(value)}::numeric`;
}

function buildLessonTypesInsert(rows: CourseSqlRow[]): string {
	const idByName = new Map<string, string>();
	const costByName = new Map<string, string | null>();
	for (const row of rows) {
		if (!idByName.has(row.lessonTypeName)) {
			idByName.set(row.lessonTypeName, row.lessonTypeId);
			costByName.set(row.lessonTypeName, row.costCenter);
		} else if (costByName.get(row.lessonTypeName) == null && row.costCenter != null) {
			costByName.set(row.lessonTypeName, row.costCenter);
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

function buildOfferingsInsert(rows: CourseSqlRow[]): string {
	if (rows.length === 0) {
		return `  RAISE NOTICE 'public.offerings: 0 row(s) inserted (nothing to import)';
`;
	}

	const tuples = rows
		.map((row) => {
			const series = row.seriesLessonCount == null ? 'NULL::integer' : sqlInteger(row.seriesLessonCount);
			return `  (${sqlUuid(row.offeringId)}, ${sqlString(row.lessonTypeName)}, ${sqlString(row.offeringName)}, '${row.paymentMode}'::public.offering_payment_mode, ${sqlInteger(row.minParticipants)}, ${sqlInteger(row.maxParticipants)}, '${row.eventMode}'::public.offering_event_mode, ${series}, '${row.emptyClassPolicy}'::public.empty_class_policy, '${row.signupPolicy}'::public.offering_signup_policy, ${sqlAge(row.minAge)}, ${sqlAge(row.maxAge)}, ${sqlBoolean(true)})`;
		})
		.join(',\n');

	return `  -- Offerings (one commercial plan per subject variant)
  INSERT INTO public.offerings (
    id, lesson_type_id, name, payment_mode, min_participants, max_participants,
    event_mode, series_lesson_count, empty_class_policy, signup_policy, min_age, max_age, is_active
  )
  SELECT v.id, lt.id, v.name, v.payment_mode, v.min_participants, v.max_participants,
    v.event_mode, v.series_lesson_count, v.empty_class_policy, v.signup_policy, v.min_age, v.max_age, v.is_active
  FROM (VALUES
${tuples}
  ) AS v(id, lesson_type_name, name, payment_mode, min_participants, max_participants, event_mode, series_lesson_count, empty_class_policy, signup_policy, min_age, max_age, is_active)
  INNER JOIN public.lesson_types lt ON lt.name = v.lesson_type_name
  WHERE NOT EXISTS (
    SELECT 1 FROM public.offerings o
    WHERE o.lesson_type_id = lt.id AND o.name = v.name
  );
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'public.offerings: % row(s) inserted (existing skipped)', n;
`;
}

function buildOfferingOptionsInsert(rows: CourseSqlRow[]): string {
	const optionTuples: string[] = [];
	for (const row of rows) {
		for (const opt of row.options) {
			optionTuples.push(
				`  (${sqlUuid(opt.optionId)}, ${sqlString(row.lessonTypeName)}, ${sqlString(row.offeringName)}, ${sqlInteger(opt.durationMinutes)}, '${opt.frequency}'::public.lesson_frequency, ${sqlInteger(opt.priceYouthCents)}, ${sqlInteger(opt.priceAdultCents)})`,
			);
		}
	}

	if (optionTuples.length === 0) {
		return `  RAISE NOTICE 'public.offering_options: 0 row(s) inserted (nothing to import)';
`;
	}

	const valuesSql = optionTuples.join(',\n');
	return `  -- Offering options (duration/frequency/youth/adult cents per offering)
  INSERT INTO public.offering_options (
    id, offering_id, duration_minutes, frequency, price_youth_cents, price_adult_cents
  )
  SELECT v.id, o.id, v.duration_minutes, v.frequency, v.price_youth_cents, v.price_adult_cents
  FROM (VALUES
${valuesSql}
  ) AS v(id, lesson_type_name, offering_name, duration_minutes, frequency, price_youth_cents, price_adult_cents)
  INNER JOIN public.lesson_types lt ON lt.name = v.lesson_type_name
  INNER JOIN public.offerings o ON o.lesson_type_id = lt.id AND o.name = v.offering_name
  WHERE NOT EXISTS (
    SELECT 1 FROM public.offering_options oo
    WHERE oo.offering_id = o.id
      AND oo.duration_minutes = v.duration_minutes
      AND oo.frequency = v.frequency
  );
  GET DIAGNOSTICS n = ROW_COUNT;
  RAISE NOTICE 'public.offering_options: % row(s) inserted (existing skipped)', n;
`;
}

/** Build idempotent SQL for the 17 lesson types, offerings, and offering options. */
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
${buildOfferingsInsert(rows)}
${buildOfferingOptionsInsert(rows)}END $$;
`;
}
