-- Hours report from scheduled classes, plus classmate display names.
-- Teacher hours: one class occurrence with at least one attending student = one teaching unit.
-- VAT: split that unit equally across attending students.

CREATE OR REPLACE FUNCTION public.get_hours_report(
  p_start_date date,
  p_end_date date,
  p_teacher_user_id uuid DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_result JSON;
  v_age_threshold_years integer;
BEGIN
  IF public.current_user_id() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT COALESCE((value->>'age_threshold_years')::integer, 21)
  INTO v_age_threshold_years
  FROM public.app_settings
  WHERE key = 'vat';

  IF v_age_threshold_years IS NULL OR v_age_threshold_years < 1 THEN
    v_age_threshold_years := 21;
  END IF;

  WITH
  class_occurrences AS (
    SELECT
      sc.id AS class_id,
      sc.teacher_user_id,
      sc.lesson_type_id,
      sc.duration_minutes,
      sc.day_of_week,
      sc.frequency,
      sc.start_date,
      sc.end_date,
      sc.start_time,
      d.occurrence_date
    FROM scheduled_classes sc
    CROSS JOIN LATERAL (
      SELECT gs::date AS occurrence_date
      FROM generate_series(
        GREATEST(sc.start_date, p_start_date),
        LEAST(COALESCE(sc.end_date, p_end_date), p_end_date),
        INTERVAL '1 day'
      ) AS gs
    ) d
    WHERE
      sc.class_status = 'active'
      AND EXTRACT(DOW FROM d.occurrence_date) = sc.day_of_week
      AND (p_teacher_user_id IS NULL OR sc.teacher_user_id = p_teacher_user_id)
      AND (
        sc.frequency = 'daily'
        OR sc.frequency = 'weekly'
        OR (sc.frequency = 'biweekly' AND MOD(((d.occurrence_date - sc.start_date)::INT), 14) = 0)
        OR (sc.frequency = 'monthly' AND MOD(((d.occurrence_date - sc.start_date)::INT), 28) = 0)
      )
  ),
  attending AS (
    SELECT
      co.*,
      la.student_user_id,
      CASE
        WHEN p.date_of_birth IS NOT NULL THEN
          CASE
            WHEN AGE(co.occurrence_date, p.date_of_birth) >= make_interval(years => v_age_threshold_years)
            THEN 'adult'
            ELSE 'youth'
          END
        ELSE 'unknown'
      END AS age_category
    FROM class_occurrences co
    JOIN lesson_agreements la ON la.scheduled_class_id = co.class_id
      AND la.start_date <= co.occurrence_date
      AND COALESCE(la.end_date, DATE '9999-12-31') >= co.occurrence_date
    LEFT JOIN profiles p ON p.user_id = la.student_user_id
    WHERE NOT EXISTS (
      SELECT 1
      FROM agenda_events ae
      JOIN agenda_event_deviations lad ON lad.event_id = ae.id
      WHERE ae.source_type = 'scheduled_class'::public.agenda_event_source_type
        AND ae.source_id = co.class_id
        AND (
          (
            lad.is_cancelled = true
            AND (
              (lad.spans_future_occurrences = false AND lad.original_date = co.occurrence_date)
              OR
              (lad.spans_future_occurrences = true
               AND lad.original_date <= co.occurrence_date
               AND (lad.spans_end_date IS NULL OR lad.spans_end_date >= co.occurrence_date)
               AND NOT EXISTS (
                 SELECT 1
                 FROM agenda_events ae2
                 JOIN agenda_event_deviations override ON override.event_id = ae2.id
                 WHERE ae2.source_type = 'scheduled_class'::public.agenda_event_source_type
                   AND ae2.source_id = co.class_id
                   AND override.spans_future_occurrences = false
                   AND override.original_date = co.occurrence_date
                   AND override.is_cancelled = false
               )
              )
            )
          )
          OR (
            lad.original_date = co.occurrence_date
            AND lad.cancelled_participant_ids IS NOT NULL
            AND la.student_user_id = ANY (lad.cancelled_participant_ids)
          )
        )
    )
  ),
  occurrence_counts AS (
    SELECT class_id, occurrence_date, COUNT(*)::numeric AS attending_count
    FROM attending
    GROUP BY class_id, occurrence_date
  ),
  enriched_lessons AS (
    SELECT
      a.teacher_user_id,
      a.lesson_type_id,
      a.age_category,
      (a.duration_minutes::numeric / oc.attending_count) AS minutes_weight,
      1::numeric AS count_weight
    FROM attending a
    JOIN occurrence_counts oc
      ON oc.class_id = a.class_id AND oc.occurrence_date = a.occurrence_date
  ),
  aggregated_lessons AS (
    SELECT
      e.teacher_user_id,
      e.lesson_type_id,
      e.age_category,
      SUM(e.minutes_weight) AS total_minutes,
      SUM(e.count_weight) AS lesson_count
    FROM enriched_lessons e
    GROUP BY e.teacher_user_id, e.lesson_type_id, e.age_category
  ),
  lesson_rows AS (
    SELECT
      json_build_object(
        'source_type', 'lesson',
        'teacher_user_id', a.teacher_user_id,
        'teacher_name', COALESCE(
          COALESCE(p.first_name, atd.first_name) || ' ' || COALESCE(p.last_name, atd.last_name),
          COALESCE(p.first_name, atd.first_name),
          COALESCE(p.last_name, atd.last_name),
          p.email
        ),
        'lesson_type_id', a.lesson_type_id,
        'lesson_type_name', lt.name,
        'lesson_type_color', lt.color,
        'lesson_type_icon', lt.icon,
        'age_category', a.age_category,
        'total_minutes', a.total_minutes,
        'lesson_count', a.lesson_count,
        'project_id', NULL,
        'project_name', NULL
      ) AS row_json,
      COALESCE(
        COALESCE(p.first_name, atd.first_name) || ' ' || COALESCE(p.last_name, atd.last_name),
        p.email,
        COALESCE(p.first_name, atd.first_name),
        COALESCE(p.last_name, atd.last_name)
      ) AS sort_name,
      lt.name AS sort_category_name,
      a.age_category AS sort_age
    FROM aggregated_lessons a
    INNER JOIN teachers t ON a.teacher_user_id = t.user_id
    LEFT JOIN profiles p ON t.user_id = p.user_id
    LEFT JOIN assigned_teacher_display atd ON atd.user_id = a.teacher_user_id
    INNER JOIN lesson_types lt ON a.lesson_type_id = lt.id
    WHERE p.user_id IS NOT NULL OR atd.user_id IS NOT NULL
  ),
  project_single_events AS (
    SELECT
      ae.id AS event_id,
      ae.source_id AS project_id,
      ae.start_date AS occurrence_date,
      ae.start_time,
      ae.end_time
    FROM agenda_events ae
    WHERE ae.source_type = 'project'::public.agenda_event_source_type
      AND ae.recurring = false
      AND ae.start_date BETWEEN p_start_date AND p_end_date
      AND ae.end_time IS NOT NULL
  ),
  project_recurring_events AS (
    SELECT
      ae.id AS event_id,
      ae.source_id AS project_id,
      d.occurrence_date,
      ae.start_time,
      ae.end_time
    FROM agenda_events ae
    CROSS JOIN LATERAL (
      SELECT gs::date AS occurrence_date
      FROM generate_series(
        GREATEST(ae.start_date, p_start_date),
        LEAST(COALESCE(ae.recurring_end_date, COALESCE(ae.end_date, p_end_date)), p_end_date),
        CASE ae.recurring_frequency
          WHEN 'daily' THEN INTERVAL '1 day'
          WHEN 'weekly' THEN INTERVAL '7 days'
          WHEN 'biweekly' THEN INTERVAL '14 days'
          WHEN 'monthly' THEN INTERVAL '28 days'
          ELSE INTERVAL '7 days'
        END
      ) AS gs
    ) d
    WHERE ae.source_type = 'project'::public.agenda_event_source_type
      AND ae.recurring = true
      AND ae.end_time IS NOT NULL
  ),
  all_project_occurrences AS (
    SELECT * FROM project_single_events
    UNION ALL
    SELECT * FROM project_recurring_events
  ),
  non_cancelled_project_occurrences AS (
    SELECT apo.*
    FROM all_project_occurrences apo
    WHERE NOT EXISTS (
      SELECT 1
      FROM agenda_event_deviations d
      WHERE d.event_id = apo.event_id
        AND d.is_cancelled = true
        AND (
          (d.spans_future_occurrences = false AND d.original_date = apo.occurrence_date)
          OR
          (d.spans_future_occurrences = true
           AND d.original_date <= apo.occurrence_date
           AND (d.spans_end_date IS NULL OR d.spans_end_date >= apo.occurrence_date)
           AND NOT EXISTS (
             SELECT 1
             FROM agenda_event_deviations override_dev
             WHERE override_dev.event_id = apo.event_id
               AND override_dev.spans_future_occurrences = false
               AND override_dev.original_date = apo.occurrence_date
               AND override_dev.is_cancelled = false
           )
          )
        )
    )
  ),
  enriched_projects AS (
    SELECT
      ap.user_id AS teacher_user_id,
      ncpo.project_id,
      proj.name AS project_name,
      EXTRACT(EPOCH FROM (ncpo.end_time - ncpo.start_time)) / 60 AS duration_minutes
    FROM non_cancelled_project_occurrences ncpo
    INNER JOIN agenda_participants ap ON ap.event_id = ncpo.event_id
    INNER JOIN teachers t ON t.user_id = ap.user_id
    INNER JOIN projects proj ON proj.id = ncpo.project_id
    WHERE (p_teacher_user_id IS NULL OR ap.user_id = p_teacher_user_id)
  ),
  aggregated_projects AS (
    SELECT
      ep.teacher_user_id,
      ep.project_id,
      ep.project_name,
      SUM(ep.duration_minutes)::numeric AS total_minutes,
      COUNT(*)::numeric AS event_count
    FROM enriched_projects ep
    GROUP BY ep.teacher_user_id, ep.project_id, ep.project_name
  ),
  project_rows AS (
    SELECT
      json_build_object(
        'source_type', 'project',
        'teacher_user_id', ap.teacher_user_id,
        'teacher_name', COALESCE(
          COALESCE(p.first_name, atd.first_name) || ' ' || COALESCE(p.last_name, atd.last_name),
          COALESCE(p.first_name, atd.first_name),
          COALESCE(p.last_name, atd.last_name),
          p.email
        ),
        'lesson_type_id', NULL,
        'lesson_type_name', NULL,
        'lesson_type_color', NULL,
        'lesson_type_icon', NULL,
        'age_category', 'unknown',
        'total_minutes', ap.total_minutes,
        'lesson_count', ap.event_count,
        'project_id', ap.project_id,
        'project_name', ap.project_name
      ) AS row_json,
      COALESCE(
        COALESCE(p.first_name, atd.first_name) || ' ' || COALESCE(p.last_name, atd.last_name),
        p.email,
        COALESCE(p.first_name, atd.first_name),
        COALESCE(p.last_name, atd.last_name)
      ) AS sort_name,
      ap.project_name AS sort_category_name,
      'unknown' AS sort_age
    FROM aggregated_projects ap
    LEFT JOIN profiles p ON ap.teacher_user_id = p.user_id
    LEFT JOIN assigned_teacher_display atd ON atd.user_id = ap.teacher_user_id
    WHERE p.user_id IS NOT NULL OR atd.user_id IS NOT NULL
  ),
  all_rows AS (
    SELECT row_json, sort_name, sort_category_name, sort_age FROM lesson_rows
    UNION ALL
    SELECT row_json, sort_name, sort_category_name, sort_age FROM project_rows
  )
  SELECT json_build_object(
    'data', COALESCE(
      (SELECT json_agg(r.row_json ORDER BY r.sort_name, r.sort_category_name, r.sort_age)
       FROM all_rows r),
      '[]'::json
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_hours_report(date, date, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_hours_report(date, date, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_hours_report(date, date, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_class_roster_display_names(
  _scheduled_class_id uuid,
  _on_date date
)
RETURNS TABLE (student_user_id uuid, display_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF public.current_user_id() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    public.is_privileged()
    OR EXISTS (
      SELECT 1 FROM public.scheduled_classes sc
      WHERE sc.id = _scheduled_class_id
        AND sc.teacher_user_id = private.get_teacher_user_id(public.current_user_id())
    )
    OR EXISTS (
      SELECT 1 FROM public.lesson_agreements la
      WHERE la.scheduled_class_id = _scheduled_class_id
        AND la.student_user_id = public.current_user_id()
        AND la.start_date <= _on_date
        AND COALESCE(la.end_date, DATE '9999-12-31') >= _on_date
    )
  ) THEN
    RAISE EXCEPTION 'Permission denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT vp.user_id, vp.display_name
  FROM public.lesson_agreements la
  JOIN public.view_profiles_with_display_name vp ON vp.user_id = la.student_user_id
  WHERE la.scheduled_class_id = _scheduled_class_id
    AND la.start_date <= _on_date
    AND COALESCE(la.end_date, DATE '9999-12-31') >= _on_date
    AND la.student_user_id IS DISTINCT FROM public.current_user_id();
END;
$$;

ALTER FUNCTION public.get_class_roster_display_names(uuid, date) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_class_roster_display_names(uuid, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_class_roster_display_names(uuid, date) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_class_roster_display_names(uuid, date) TO authenticated;
