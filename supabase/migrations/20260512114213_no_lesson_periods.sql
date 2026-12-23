CREATE TABLE public.no_lesson_periods (
	id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	name TEXT NOT NULL,
	start_date DATE NOT NULL,
	end_date DATE NOT NULL,
	description TEXT,
	CONSTRAINT no_lesson_periods_dates_check CHECK (end_date >= start_date)
);

CREATE INDEX idx_no_lesson_periods_dates ON public.no_lesson_periods (start_date, end_date);

SELECT public.apply_audit_trail('public.no_lesson_periods'::regclass);

ALTER TABLE public.no_lesson_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.no_lesson_periods FORCE ROW LEVEL SECURITY;

CREATE POLICY no_lesson_periods_select_all
ON public.no_lesson_periods
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY no_lesson_periods_insert_admin
ON public.no_lesson_periods
FOR INSERT
TO authenticated
WITH CHECK (is_admin() OR is_site_admin());

CREATE POLICY no_lesson_periods_update_admin
ON public.no_lesson_periods
FOR UPDATE
TO authenticated
USING (is_admin() OR is_site_admin())
WITH CHECK (is_admin() OR is_site_admin());

CREATE POLICY no_lesson_periods_delete_admin
ON public.no_lesson_periods
FOR DELETE
TO authenticated
USING (is_admin() OR is_site_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.no_lesson_periods TO authenticated;
REVOKE ALL ON TABLE public.no_lesson_periods FROM anon;

-- Cached series end dates follow no-lesson periods. N taught occurrences is the source of truth.
CREATE OR REPLACE FUNCTION public.recompute_fixed_series_end_dates()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_class public.scheduled_classes%ROWTYPE;
  v_end date;
  v_count integer;
  v_day date;
  v_step integer;
BEGIN
  FOR v_class IN
    SELECT sc.* FROM public.scheduled_classes sc
    JOIN public.lesson_forms lf ON lf.id = sc.lesson_form_id
    WHERE lf.event_mode = 'fixed_series' AND sc.series_lesson_count IS NOT NULL
  LOOP
    v_count := 0;
    v_day := v_class.start_date;
    v_step := CASE v_class.frequency
      WHEN 'daily' THEN 1
      WHEN 'weekly' THEN 7
      WHEN 'biweekly' THEN 14
      WHEN 'monthly' THEN 28
      ELSE 7
    END;
    WHILE v_count < v_class.series_lesson_count LOOP
      IF EXTRACT(DOW FROM v_day) = v_class.day_of_week
         AND NOT EXISTS (
           SELECT 1 FROM public.no_lesson_periods nlp
           WHERE v_day BETWEEN nlp.start_date AND nlp.end_date
         )
         AND NOT EXISTS (
           SELECT 1
           FROM public.agenda_events ae
           JOIN public.agenda_event_deviations d ON d.event_id = ae.id
           WHERE ae.source_type = 'scheduled_class'::public.agenda_event_source_type
             AND ae.source_id = v_class.id
             AND d.is_cancelled = true
             AND d.needs_reschedule = true
             AND (
               (d.spans_future_occurrences = false AND d.original_date = v_day)
               OR (
                 d.spans_future_occurrences = true
                 AND d.original_date <= v_day
                 AND (d.spans_end_date IS NULL OR d.spans_end_date >= v_day)
               )
             )
         )
      THEN
        v_count := v_count + 1;
        v_end := v_day;
      END IF;
      v_day := v_day + v_step;
      IF v_day > v_class.start_date + 800 THEN
        EXIT;
      END IF;
    END LOOP;

    UPDATE public.scheduled_classes SET end_date = v_end WHERE id = v_class.id;
    -- Paused or closed classes keep the history cap written by the agenda sync trigger.
    IF v_class.class_status = 'active' THEN
      UPDATE public.agenda_events
      SET end_date = v_end, recurring_end_date = v_end
      WHERE source_type = 'scheduled_class'::public.agenda_event_source_type
        AND source_id = v_class.id;
    END IF;
  END LOOP;
END;
$$;

ALTER FUNCTION public.recompute_fixed_series_end_dates() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.recompute_fixed_series_end_dates() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.recompute_fixed_series_end_dates() FROM anon;
REVOKE EXECUTE ON FUNCTION public.recompute_fixed_series_end_dates() FROM authenticated;

CREATE OR REPLACE FUNCTION public.trg_recompute_fixed_series_end_dates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  PERFORM public.recompute_fixed_series_end_dates();
  RETURN COALESCE(NEW, OLD);
END;
$$;

ALTER FUNCTION public.trg_recompute_fixed_series_end_dates() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.trg_recompute_fixed_series_end_dates() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trg_recompute_fixed_series_end_dates() FROM anon;
REVOKE EXECUTE ON FUNCTION public.trg_recompute_fixed_series_end_dates() FROM authenticated;

CREATE TRIGGER trg_no_lesson_periods_recompute_series
AFTER INSERT OR UPDATE OR DELETE ON public.no_lesson_periods
FOR EACH STATEMENT
EXECUTE FUNCTION public.trg_recompute_fixed_series_end_dates();

CREATE TRIGGER trg_agenda_deviations_recompute_series
AFTER INSERT OR UPDATE OR DELETE ON public.agenda_event_deviations
FOR EACH STATEMENT
EXECUTE FUNCTION public.trg_recompute_fixed_series_end_dates();

