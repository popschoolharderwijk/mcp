-- Signup requests: lesson form + optional option + optional scheduled class.
-- Public signup writes only via service_role edge (submit/confirm).

DO $$ BEGIN
  CREATE TYPE public.signup_request_status AS ENUM (
    'awaiting_confirmation',
    'pending',
    'trial_scheduled',
    'trial_given',
    'agreement_requested',
    'agreement_declined',
    'agreement_created',
    'rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.lesson_signup_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_type_id uuid NOT NULL REFERENCES public.lesson_types(id) ON DELETE RESTRICT,
  lesson_form_id uuid NOT NULL REFERENCES public.lesson_forms(id) ON DELETE RESTRICT,
  lesson_form_option_id uuid NULL REFERENCES public.lesson_form_options(id) ON DELETE SET NULL,
  scheduled_class_id uuid NULL REFERENCES public.scheduled_classes(id) ON DELETE SET NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text NOT NULL,
  phone_number text NULL,
  date_of_birth date NOT NULL,
  parent_name text NULL,
  parent_email text NULL,
  parent_phone_number text NULL,
  notes text NULL,
  status public.signup_request_status NOT NULL DEFAULT 'pending',
  confirmation_token_hash text NULL,
  confirmation_expires_at timestamptz NULL,
  student_decision_at timestamptz NULL,
  created_agreement_id uuid NULL REFERENCES public.lesson_agreements(id) ON DELETE SET NULL,
  signup_source text NULL,
  processed_by uuid NULL,
  processed_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS idx_lesson_signup_requests_status
  ON public.lesson_signup_requests(status);
CREATE INDEX IF NOT EXISTS idx_lesson_signup_requests_lesson_form_id
  ON public.lesson_signup_requests(lesson_form_id);
CREATE INDEX IF NOT EXISTS idx_lesson_signup_requests_scheduled_class_id
  ON public.lesson_signup_requests(scheduled_class_id);
CREATE UNIQUE INDEX IF NOT EXISTS lesson_signup_requests_confirmation_token_hash_uidx
  ON public.lesson_signup_requests (confirmation_token_hash)
  WHERE confirmation_token_hash IS NOT NULL;

SELECT public.apply_audit_trail('public.lesson_signup_requests'::regclass);

CREATE INDEX IF NOT EXISTS idx_lesson_signup_requests_created_at
  ON public.lesson_signup_requests (created_at DESC);

ALTER TABLE public.lesson_signup_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_signup_requests FORCE ROW LEVEL SECURITY;

CREATE POLICY lesson_signup_requests_select
  ON public.lesson_signup_requests
  FOR SELECT
  TO authenticated
  USING (
    is_privileged()
    OR lower(email) = lower((SELECT p.email FROM public.profiles p WHERE p.user_id = current_user_id()))
  );

CREATE POLICY lesson_signup_requests_update_staff
  ON public.lesson_signup_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_privileged())
  WITH CHECK (public.is_privileged());

CREATE POLICY lesson_signup_requests_delete_staff
  ON public.lesson_signup_requests
  FOR DELETE
  TO authenticated
  USING (public.is_privileged());

GRANT SELECT, UPDATE, DELETE ON public.lesson_signup_requests TO authenticated;
GRANT ALL ON public.lesson_signup_requests TO service_role;
REVOKE ALL ON public.lesson_signup_requests FROM anon;

-- Peak concurrent seats on any calendar day. Sequential non-overlapping agreements do not stack.
CREATE OR REPLACE FUNCTION private.scheduled_class_peak_seats(p_class_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  WITH ranges AS (
    SELECT
      la.start_date,
      COALESCE(la.end_date, DATE '9999-12-31') AS end_date
    FROM public.lesson_agreements la
    WHERE la.scheduled_class_id = p_class_id
      AND COALESCE(la.end_date, DATE '9999-12-31') >= CURRENT_DATE
  ),
  bounds AS (
    SELECT MIN(start_date) AS range_start, MAX(end_date) AS range_end
    FROM ranges
  ),
  days AS (
    SELECT gs::date AS occurrence_date
    FROM bounds
    CROSS JOIN LATERAL generate_series(
      bounds.range_start,
      LEAST(bounds.range_end, bounds.range_start + 800),
      INTERVAL '1 day'
    ) AS gs
    WHERE bounds.range_start IS NOT NULL
  )
  SELECT COALESCE(MAX(day_count.cnt), 0)::integer
  FROM (
    SELECT COUNT(*)::integer AS cnt
    FROM days
    JOIN ranges ON ranges.start_date <= days.occurrence_date
      AND ranges.end_date >= days.occurrence_date
    GROUP BY days.occurrence_date
  ) AS day_count;
$$;

ALTER FUNCTION private.scheduled_class_peak_seats(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.scheduled_class_peak_seats(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.scheduled_class_peak_seats(uuid) FROM anon, authenticated;

-- Joinable keep-policy classes for public signup. Anon reads this RPC.
CREATE OR REPLACE FUNCTION public.get_public_signup_joinable_classes(
  p_lesson_type_id uuid,
  p_lesson_form_id uuid,
  p_date_of_birth date
)
RETURNS TABLE (
  id uuid,
  teacher_name text,
  day_of_week integer,
  start_time time,
  duration_minutes integer,
  frequency public.lesson_frequency,
  price_youth_cents integer,
  price_adult_cents integer,
  min_age numeric,
  max_age numeric,
  seats_left integer,
  start_date date
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_form public.lesson_forms%ROWTYPE;
  v_age numeric;
BEGIN
  SELECT lf.* INTO v_form
  FROM public.lesson_forms lf
  WHERE lf.id = p_lesson_form_id
    AND lf.is_active = true;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF v_form.signup_policy <> 'join_class' THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.lesson_type_lesson_forms ltlf
    JOIN public.lesson_types lt ON lt.id = ltlf.lesson_type_id
    WHERE ltlf.lesson_type_id = p_lesson_type_id
      AND ltlf.lesson_form_id = p_lesson_form_id
      AND ltlf.is_active = true
      AND lt.is_active = true
  ) THEN
    RETURN;
  END IF;

  v_age := private.age_years_on(p_date_of_birth, CURRENT_DATE);

  RETURN QUERY
  SELECT
    sc.id,
    COALESCE(NULLIF(TRIM(COALESCE(p.first_name, '') || ' ' || COALESCE(p.last_name, '')), ''), p.email) AS teacher_name,
    sc.day_of_week,
    sc.start_time,
    sc.duration_minutes,
    sc.frequency,
    sc.price_youth_cents,
    sc.price_adult_cents,
    sc.min_age,
    sc.max_age,
    GREATEST(
      0,
      sc.max_participants - private.scheduled_class_peak_seats(sc.id)
    ) AS seats_left,
    sc.start_date
  FROM public.scheduled_classes sc
  JOIN public.profiles p ON p.user_id = sc.teacher_user_id
  WHERE sc.lesson_type_id = p_lesson_type_id
    AND sc.lesson_form_id = p_lesson_form_id
    AND sc.class_status IN ('forming', 'active')
    AND sc.empty_class_policy = 'keep'
    AND private.age_in_audience_range(v_age, sc.min_age, sc.max_age)
    AND (
      v_form.event_mode <> 'fixed_series'
      OR sc.start_date > CURRENT_DATE
    )
    AND private.scheduled_class_peak_seats(sc.id) < sc.max_participants;
END;
$$;

ALTER FUNCTION public.get_public_signup_joinable_classes(uuid, uuid, date) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_public_signup_joinable_classes(uuid, uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_signup_joinable_classes(uuid, uuid, date) TO anon, authenticated;
