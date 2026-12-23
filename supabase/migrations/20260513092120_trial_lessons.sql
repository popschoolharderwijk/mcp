-- ============================================================================
-- Trial lessons table (planning / agenda record under a signup request)
-- Status for the funnel lives on lesson_signup_requests; trial_lessons tracks schedule + given/cancel timestamps.
-- ============================================================================
CREATE TABLE public.trial_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  signup_request_id uuid NOT NULL REFERENCES public.lesson_signup_requests(id) ON DELETE CASCADE,
  student_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  teacher_user_id uuid NOT NULL REFERENCES public.teachers(user_id) ON DELETE RESTRICT,
  lesson_type_id uuid NOT NULL REFERENCES public.lesson_types(id) ON DELETE RESTRICT,
  lesson_form_id uuid REFERENCES public.lesson_forms(id) ON DELETE SET NULL,
  lesson_form_option_id uuid REFERENCES public.lesson_form_options(id) ON DELETE SET NULL,
  scheduled_class_id uuid REFERENCES public.scheduled_classes(id) ON DELETE SET NULL,
  scheduled_date date NOT NULL,
  scheduled_start_time time NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  agenda_event_id uuid REFERENCES public.agenda_events(id) ON DELETE SET NULL,
  given_at timestamptz NULL,
  cancelled_at timestamptz NULL,
  notes text
);

CREATE INDEX idx_trial_lessons_student ON public.trial_lessons(student_user_id);
CREATE INDEX idx_trial_lessons_teacher ON public.trial_lessons(teacher_user_id);
CREATE INDEX idx_trial_lessons_signup ON public.trial_lessons(signup_request_id);
CREATE INDEX idx_trial_lessons_agenda_event ON public.trial_lessons(agenda_event_id);
-- At most one active (non-cancelled) trial per signup; a new trial can be scheduled after cancel.
CREATE UNIQUE INDEX idx_trial_lessons_active_signup
  ON public.trial_lessons(signup_request_id)
  WHERE cancelled_at IS NULL;

SELECT public.apply_audit_trail('public.trial_lessons'::regclass);

ALTER TABLE public.trial_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_lessons FORCE ROW LEVEL SECURITY;

-- Consolidated PERMISSIVE policies
CREATE POLICY trial_lessons_select ON public.trial_lessons
  FOR SELECT TO authenticated
  USING (
    public.is_self_or_privileged(student_user_id)
    OR teacher_user_id = private.get_teacher_user_id(public.current_user_id())
  );

CREATE POLICY trial_lessons_insert_staff ON public.trial_lessons
  FOR INSERT TO authenticated
  WITH CHECK (public.is_privileged());

-- Privileged: any column (+ cancel side-effects). Assigned teacher: schedule columns or given_at while active.
CREATE POLICY trial_lessons_update ON public.trial_lessons
  FOR UPDATE TO authenticated
  USING (public.is_self_or_privileged(teacher_user_id))
  WITH CHECK (public.is_self_or_privileged(teacher_user_id));

-- Teacher may edit schedule fields or set given_at while cancelled_at/given_at are still null.
-- Only privileged may set cancelled_at on a not-yet-given trial (clears agenda_event_id here; hard-delete in AFTER trigger).
-- A given trial (given_at set) can never be cancelled — for privileged and student paths alike.
-- No JWT (service_role / seeds) counts as privileged so edge can link agenda_event_id.
CREATE OR REPLACE FUNCTION public.enforce_trial_lesson_nonprivileged_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_privileged boolean := public.is_privileged() OR auth.uid() IS NULL;
  v_signup_status public.signup_request_status;
BEGIN
  IF NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at THEN
    IF NEW.cancelled_at IS NOT NULL AND OLD.given_at IS NOT NULL THEN
      RAISE EXCEPTION 'Trial cannot be cancelled after it was given' USING ERRCODE = '22023';
    END IF;
    IF NOT v_privileged THEN
      -- Owning student may cancel an active, not-yet-given trial via submit_trial_decision('cancel').
      -- Students have no UPDATE RLS on trial_lessons; this path is for the SECURITY DEFINER RPC only.
      IF NEW.student_user_id IS DISTINCT FROM public.current_user_id()
         OR OLD.cancelled_at IS NOT NULL
         OR NEW.cancelled_at IS NULL
      THEN
        RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
      END IF;
    END IF;
    IF NEW.cancelled_at IS NOT NULL THEN
      -- Clear FK before AFTER trigger deletes the event (avoids ON DELETE SET NULL re-updating this row).
      NEW.agenda_event_id := NULL;
    END IF;
    -- Cancel clears agenda_event_id; return before the non-privileged field guard below.
    RETURN NEW;
  END IF;

  IF v_privileged THEN
    RETURN NEW;
  END IF;

  IF NEW.student_user_id IS DISTINCT FROM OLD.student_user_id
     OR NEW.teacher_user_id IS DISTINCT FROM OLD.teacher_user_id
     OR NEW.lesson_type_id IS DISTINCT FROM OLD.lesson_type_id
     OR NEW.lesson_form_option_id IS DISTINCT FROM OLD.lesson_form_option_id
     OR NEW.lesson_form_id IS DISTINCT FROM OLD.lesson_form_id
     OR NEW.scheduled_class_id IS DISTINCT FROM OLD.scheduled_class_id
     OR NEW.notes IS DISTINCT FROM OLD.notes
     OR NEW.signup_request_id IS DISTINCT FROM OLD.signup_request_id
     OR NEW.agenda_event_id IS DISTINCT FROM OLD.agenda_event_id
  THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;

  IF OLD.cancelled_at IS NOT NULL OR OLD.given_at IS NOT NULL THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;

  IF NEW.given_at IS DISTINCT FROM OLD.given_at THEN
    IF NEW.given_at IS NULL THEN
      RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
    END IF;
    SELECT status INTO v_signup_status
      FROM public.lesson_signup_requests
     WHERE id = NEW.signup_request_id;
    IF v_signup_status IS DISTINCT FROM 'trial_scheduled' THEN
      RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_trial_lesson_nonprivileged_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_trial_lesson_nonprivileged_update() FROM anon;
REVOKE EXECUTE ON FUNCTION public.enforce_trial_lesson_nonprivileged_update() FROM authenticated;

CREATE TRIGGER trg_enforce_trial_lesson_nonprivileged_update
  BEFORE UPDATE ON public.trial_lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_trial_lesson_nonprivileged_update();

-- When given_at is set/cleared, keep linked signup status in sync (trial_scheduled ↔ trial_given).
CREATE OR REPLACE FUNCTION public.sync_signup_status_on_trial_given()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF NEW.given_at IS NOT NULL AND OLD.given_at IS NULL THEN
    UPDATE public.lesson_signup_requests
       SET status = 'trial_given'
     WHERE id = NEW.signup_request_id
       AND status = 'trial_scheduled';
  ELSIF NEW.given_at IS NULL AND OLD.given_at IS NOT NULL THEN
    UPDATE public.lesson_signup_requests
       SET status = 'trial_scheduled'
     WHERE id = NEW.signup_request_id
       AND status = 'trial_given';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_signup_status_on_trial_given() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_signup_status_on_trial_given() FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_signup_status_on_trial_given() FROM authenticated;

CREATE TRIGGER trg_sync_signup_status_on_trial_given
  AFTER UPDATE OF given_at ON public.trial_lessons
  FOR EACH ROW
  WHEN (
    NEW.cancelled_at IS NULL
    AND (
      (NEW.given_at IS NOT NULL AND OLD.given_at IS NULL)
      OR (NEW.given_at IS NULL AND OLD.given_at IS NOT NULL)
    )
  )
  EXECUTE FUNCTION public.sync_signup_status_on_trial_given();

-- Hard-delete linked agenda events after cancel, then reset signup status to pending when still scheduled.
-- Cancel is only allowed before given_at; status after trial_given is never reset by this path.
CREATE OR REPLACE FUNCTION public.sync_signup_and_agenda_on_trial_cancelled()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF OLD.agenda_event_id IS NOT NULL THEN
    DELETE FROM public.agenda_events WHERE id = OLD.agenda_event_id;
  END IF;
  DELETE FROM public.agenda_events
   WHERE source_type = 'trial_lesson'::public.agenda_event_source_type
     AND source_id = NEW.id;

  UPDATE public.lesson_signup_requests
     SET status = 'pending'
   WHERE id = NEW.signup_request_id
     AND status = 'trial_scheduled';

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_signup_and_agenda_on_trial_cancelled() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_signup_and_agenda_on_trial_cancelled() FROM anon;
REVOKE EXECUTE ON FUNCTION public.sync_signup_and_agenda_on_trial_cancelled() FROM authenticated;

CREATE TRIGGER trg_sync_signup_and_agenda_on_trial_cancelled
  AFTER UPDATE OF cancelled_at ON public.trial_lessons
  FOR EACH ROW
  WHEN (NEW.cancelled_at IS NOT NULL AND OLD.cancelled_at IS NULL)
  EXECUTE FUNCTION public.sync_signup_and_agenda_on_trial_cancelled();

CREATE POLICY trial_lessons_delete_staff ON public.trial_lessons
  FOR DELETE TO authenticated
  USING (public.is_privileged());

-- Students and assigned teachers linked via trial_lessons can read signup request status
-- (extends email-match / privileged policy).
DROP POLICY IF EXISTS lesson_signup_requests_select ON public.lesson_signup_requests;
CREATE POLICY lesson_signup_requests_select
  ON public.lesson_signup_requests
  FOR SELECT
  TO authenticated
  USING (
    is_privileged()
    OR lower(email) = lower((SELECT p.email FROM public.profiles p WHERE p.user_id = current_user_id()))
    OR EXISTS (
      SELECT 1
      FROM public.trial_lessons tl
      WHERE tl.signup_request_id = lesson_signup_requests.id
        AND tl.cancelled_at IS NULL
        AND (
          tl.student_user_id = current_user_id()
          OR tl.teacher_user_id = private.get_teacher_user_id(public.current_user_id())
        )
    )
  );

-- ============================================================================
-- Extend agenda source validator for trial_lesson (CHECK is in agenda_events migration)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.validate_agenda_event_source()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public SET row_security = off
AS $$
BEGIN
  IF NEW.source_type = 'scheduled_class'::public.agenda_event_source_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.scheduled_classes WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'source_id % does not exist in scheduled_classes', NEW.source_id;
    END IF;
  ELSIF NEW.source_type = 'project'::public.agenda_event_source_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.projects WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'source_id % does not exist in projects', NEW.source_id;
    END IF;
  ELSIF NEW.source_type = 'trial_lesson'::public.agenda_event_source_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.trial_lessons WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'source_id % does not exist in trial_lessons', NEW.source_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Cascade delete agenda_events when a trial lesson is removed
CREATE TRIGGER trg_cascade_delete_agenda_events_trial_lesson
  BEFORE DELETE ON public.trial_lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.cascade_delete_agenda_events_for_source('trial_lesson');

-- ============================================================================
-- RPC: student submits trial decision (confirm | decline) → updates parent signup status
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_trial_decision(
  p_trial_id uuid,
  p_decision text
)
RETURNS public.trial_lessons
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_trial public.trial_lessons%ROWTYPE;
  v_uid uuid := auth.uid();
  v_signup_status public.signup_request_status;
  v_new_status public.signup_request_status;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('confirm', 'decline', 'cancel') THEN
    RAISE EXCEPTION 'Invalid decision' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_trial FROM public.trial_lessons WHERE id = p_trial_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trial not found' USING ERRCODE = '02000';
  END IF;

  IF v_trial.student_user_id <> v_uid THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF v_trial.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Trial cannot be decided in current status' USING ERRCODE = '22023';
  END IF;

  SELECT status INTO v_signup_status
    FROM public.lesson_signup_requests
   WHERE id = v_trial.signup_request_id;

  IF p_decision = 'cancel' THEN
    IF v_trial.given_at IS NOT NULL OR v_signup_status IS DISTINCT FROM 'trial_scheduled' THEN
      RAISE EXCEPTION 'Trial cannot be decided in current status' USING ERRCODE = '22023';
    END IF;

    UPDATE public.trial_lessons
       SET cancelled_at = now()
     WHERE id = p_trial_id;

    -- Cancel trigger resets signup to pending; student withdrawal ends the funnel.
    UPDATE public.lesson_signup_requests
       SET status = 'agreement_declined',
           student_decision_at = now()
     WHERE id = v_trial.signup_request_id;

    SELECT * INTO v_trial FROM public.trial_lessons WHERE id = p_trial_id;
    RETURN v_trial;
  END IF;

  -- confirm / decline only after the trial lesson was given
  IF v_signup_status IS DISTINCT FROM 'trial_given' THEN
    RAISE EXCEPTION 'Trial cannot be decided in current status' USING ERRCODE = '22023';
  END IF;

  v_new_status := CASE
    WHEN p_decision = 'confirm' THEN 'agreement_requested'::public.signup_request_status
    ELSE 'agreement_declined'::public.signup_request_status
  END;

  UPDATE public.lesson_signup_requests
     SET status = v_new_status,
         student_decision_at = now()
   WHERE id = v_trial.signup_request_id;

  RETURN v_trial;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_trial_decision(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_trial_decision(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_trial_decision(uuid, text) TO authenticated;

COMMENT ON TABLE public.trial_lessons IS
  'Trial lesson schedule/agenda rows; funnel status lives on lesson_signup_requests.';

-- Shared link: agreement OR active (non-cancelled) trial between teacher and student.
CREATE OR REPLACE FUNCTION private.teacher_has_student_link(
  _teacher_user_id uuid,
  _student_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
BEGIN
  IF _teacher_user_id IS NULL OR _student_user_id IS NULL THEN
    RETURN FALSE;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM public.lesson_agreements la
    JOIN public.scheduled_classes sc ON sc.id = la.scheduled_class_id
    WHERE sc.teacher_user_id = _teacher_user_id
      AND la.student_user_id = _student_user_id
  ) OR EXISTS (
    SELECT 1
    FROM public.trial_lessons tl
    LEFT JOIN public.scheduled_classes sc ON sc.id = tl.scheduled_class_id
    WHERE tl.student_user_id = _student_user_id
      AND tl.cancelled_at IS NULL
      AND COALESCE(sc.teacher_user_id, tl.teacher_user_id) = _teacher_user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION private.teacher_has_student_link(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.teacher_has_student_link(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.teacher_has_student_link(uuid, uuid) TO authenticated;
ALTER FUNCTION private.teacher_has_student_link(uuid, uuid) OWNER TO postgres;

-- Display-only teacher contact for linked students. SECURITY DEFINER function reads
-- profiles; security_invoker view keeps the PostgREST table API without a definer view.
CREATE OR REPLACE FUNCTION private.assigned_teacher_display_rows()
RETURNS TABLE (
  user_id uuid,
  first_name text,
  last_name text,
  avatar_url text,
  email text,
  phone_number text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT
    p.user_id,
    p.first_name,
    p.last_name,
    p.avatar_url,
    p.email,
    p.phone_number
  FROM public.profiles p
  INNER JOIN public.teachers t ON t.user_id = p.user_id
  WHERE private.teacher_has_student_link(t.user_id, public.current_user_id());
$$;

REVOKE ALL ON FUNCTION private.assigned_teacher_display_rows() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.assigned_teacher_display_rows() FROM anon;
GRANT EXECUTE ON FUNCTION private.assigned_teacher_display_rows() TO authenticated;

CREATE OR REPLACE VIEW public.assigned_teacher_display
WITH (security_invoker = true) AS
SELECT
  user_id,
  first_name,
  last_name,
  avatar_url,
  email,
  phone_number
FROM private.assigned_teacher_display_rows();

GRANT SELECT ON public.assigned_teacher_display TO authenticated;
REVOKE ALL ON TABLE public.assigned_teacher_display FROM anon;

COMMENT ON VIEW public.assigned_teacher_display IS
  'Display-only teacher fields (name, avatar, email, phone) for the caller''s agreement or non-cancelled trial teachers. Address and date of birth stay hidden.';

-- Teacher→student profiles SELECT only. Students read teacher contact via assigned_teacher_display.
DROP POLICY IF EXISTS profiles_select ON public.profiles;

CREATE POLICY profiles_select
ON public.profiles FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(user_id)
  OR private.teacher_has_student_link(
    private.get_teacher_user_id(public.current_user_id()),
    profiles.user_id
  )
);

DROP POLICY IF EXISTS students_select ON public.students;

CREATE POLICY students_select
ON public.students FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(user_id)
  OR private.teacher_has_student_link(
    private.get_teacher_user_id(public.current_user_id()),
    students.user_id
  )
);

DROP POLICY IF EXISTS teachers_select ON public.teachers;

CREATE POLICY teachers_select
ON public.teachers FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(user_id)
  OR private.teacher_has_student_link(teachers.user_id, public.current_user_id())
);

-- Pagination RPCs: same access gate as students_select / teachers_select (agreement OR active trial).
CREATE OR REPLACE FUNCTION get_students_paginated(
  p_limit INT DEFAULT 20,
  p_offset INT DEFAULT 0,
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT 'all',
  p_lesson_type_id UUID DEFAULT NULL,
  p_sort_column TEXT DEFAULT 'name',
  p_sort_direction TEXT DEFAULT 'asc',
  p_include_agreements BOOLEAN DEFAULT false
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSON;
  v_search_pattern TEXT;
  v_sort_column TEXT;
  v_sort_direction TEXT;
  v_query TEXT;
  v_needs_pre_counts BOOLEAN;
  v_is_privileged BOOLEAN;
  v_caller_id UUID;
  v_teacher_id UUID;
BEGIN
  v_sort_column := CASE p_sort_column
    WHEN 'name' THEN 'display_name'
    WHEN 'phone_number' THEN 'phone_number'
    WHEN 'status' THEN 'active_agreements_count'
    WHEN 'agreements' THEN 'agreements_count'
    WHEN 'created_at' THEN 'created_at'
    ELSE 'display_name'
  END;

  v_sort_direction := private.pagination_sort_direction(p_sort_direction, 'ASC');

  v_search_pattern := private.pagination_search_pattern(p_search);

  v_is_privileged := public.is_privileged();
  v_caller_id := public.current_user_id();
  v_teacher_id := private.get_teacher_user_id(v_caller_id);

  v_needs_pre_counts :=
    COALESCE(p_status, 'all') IN ('active', 'inactive')
    OR COALESCE(p_sort_column, 'name') IN ('status', 'agreements');

  IF v_needs_pre_counts THEN
    v_query := format($q$
      WITH student_base AS (
        SELECT
          s.user_id, s.parent_name, s.parent_email, s.parent_phone_number,
          s.created_at, s.updated_at,
          p.email, p.first_name, p.last_name, p.phone_number, p.avatar_url, p.date_of_birth, p.display_name
        FROM students s
        INNER JOIN view_profiles_with_display_name p ON s.user_id = p.user_id
        WHERE (
          $7 IS TRUE
          OR s.user_id = $8
          OR (
            $9 IS NOT NULL
            AND private.teacher_has_student_link($9, s.user_id)
          )
        )
        AND (
          $1 IS NULL
          OR LOWER(p.email) LIKE $1
          OR LOWER(COALESCE(p.first_name, '')) LIKE $1
          OR LOWER(COALESCE(p.last_name, '')) LIKE $1
          OR LOWER(COALESCE(p.phone_number, '')) LIKE $1
          OR LOWER(p.display_name) LIKE $1
        )
      ),
      student_counts AS (
        SELECT
          la.student_user_id,
          COUNT(*) FILTER (WHERE la.is_active = TRUE)::INT AS active_count,
          COUNT(*)::INT AS agreements_count
        FROM lesson_agreements la
        INNER JOIN student_base sb ON la.student_user_id = sb.user_id
        WHERE (
          $7 IS TRUE
          OR la.student_user_id = $8
          OR ($9 IS NOT NULL AND EXISTS (
                SELECT 1 FROM scheduled_classes cls_f
                WHERE cls_f.id = la.scheduled_class_id AND cls_f.teacher_user_id = $9
              ))
        )
        GROUP BY la.student_user_id
      ),
      filtered_students AS (
        SELECT
          sb.*,
          COALESCE(sc.active_count, 0)::INT AS active_agreements_count,
          COALESCE(sc.agreements_count, 0)::INT AS agreements_count
        FROM student_base sb
        LEFT JOIN student_counts sc ON sb.user_id = sc.student_user_id
        WHERE (
          $2 = 'all'
          OR ($2 = 'active' AND COALESCE(sc.active_count, 0) > 0)
          OR ($2 = 'inactive' AND COALESCE(sc.active_count, 0) = 0)
        )
        AND (
          $3 IS NULL
          OR EXISTS (
            SELECT 1 FROM lesson_agreements la
            WHERE la.student_user_id = sb.user_id
              AND la.lesson_type_id = $3
              AND (
                $7 IS TRUE
                OR la.student_user_id = $8
                OR ($9 IS NOT NULL AND EXISTS (
                SELECT 1 FROM scheduled_classes cls_f
                WHERE cls_f.id = la.scheduled_class_id AND cls_f.teacher_user_id = $9
              ))
              )
          )
          OR EXISTS (
            SELECT 1 FROM trial_lessons tl
            WHERE tl.student_user_id = sb.user_id
              AND tl.lesson_type_id = $3
              AND tl.cancelled_at IS NULL
              AND (
                $7 IS TRUE
                OR tl.student_user_id = $8
                OR ($9 IS NOT NULL AND tl.teacher_user_id = $9)
              )
          )
        )
      ),
      filtered_total AS (
        SELECT COUNT(*)::INT AS total_count FROM filtered_students
      ),
      paginated_students AS (
        SELECT fs.*, (SELECT total_count FROM filtered_total) AS total_count
        FROM filtered_students fs
        ORDER BY %I %s NULLS LAST, display_name ASC, user_id ASC
        LIMIT $4 OFFSET $5
      ),
      page_agreements AS (
        SELECT
          la.student_user_id, la.id AS agreement_id, cls.day_of_week, cls.start_time,
          la.start_date, la.end_date, la.is_active, la.notes, cls.duration_minutes,
          cls.frequency, la.price_youth_cents, la.price_adult_cents,
          lt.id AS lesson_type_id, lt.name AS lesson_type_name,
          lt.icon AS lesson_type_icon, lt.color AS lesson_type_color,
          tp.first_name AS teacher_first_name, tp.last_name AS teacher_last_name,
          tp.avatar_url AS teacher_avatar_url,
          tp.email AS teacher_email, tp.phone_number AS teacher_phone_number
        FROM lesson_agreements la
        INNER JOIN paginated_students ps ON la.student_user_id = ps.user_id
        INNER JOIN scheduled_classes cls ON cls.id = la.scheduled_class_id
        INNER JOIN teachers t ON cls.teacher_user_id = t.user_id
        INNER JOIN view_profiles_with_display_name tp ON t.user_id = tp.user_id
        INNER JOIN lesson_types lt ON la.lesson_type_id = lt.id
        WHERE $6 IS TRUE
          AND (
            $7 IS TRUE
            OR la.student_user_id = $8
            OR ($9 IS NOT NULL AND EXISTS (
                SELECT 1 FROM scheduled_classes cls_f
                WHERE cls_f.id = la.scheduled_class_id AND cls_f.teacher_user_id = $9
              ))
          )
      )
      SELECT private.pagination_envelope(
      COALESCE(
        (SELECT JSON_AGG(
            JSON_BUILD_OBJECT(
              'id', ps.user_id, 'user_id', ps.user_id,
              'parent_name', ps.parent_name, 'parent_email', ps.parent_email,
              'parent_phone_number', ps.parent_phone_number,
              'created_at', ps.created_at, 'updated_at', ps.updated_at,
              'active_agreements_count', ps.active_agreements_count,
              'agreements_count', ps.agreements_count,
              'profile', JSON_BUILD_OBJECT(
                'email', ps.email, 'first_name', ps.first_name, 'last_name', ps.last_name,
                'phone_number', ps.phone_number, 'avatar_url', ps.avatar_url,
                'date_of_birth', ps.date_of_birth
              ),
              'agreements', CASE
                WHEN $6 IS TRUE THEN COALESCE(
                  (SELECT JSON_AGG(
                    JSON_BUILD_OBJECT(
                      'id', pa.agreement_id, 'day_of_week', pa.day_of_week,
                      'start_time', pa.start_time, 'start_date', pa.start_date,
                      'end_date', pa.end_date, 'is_active', pa.is_active, 'notes', pa.notes,
                      'teacher', JSON_BUILD_OBJECT(
                        'first_name', pa.teacher_first_name, 'last_name', pa.teacher_last_name,
                        'avatar_url', pa.teacher_avatar_url,
                        'email', pa.teacher_email, 'phone_number', pa.teacher_phone_number
                      ),
                      'lesson_type', JSON_BUILD_OBJECT(
                        'id', pa.lesson_type_id, 'name', pa.lesson_type_name,
                        'icon', pa.lesson_type_icon, 'color', pa.lesson_type_color,
                        'duration_minutes', pa.duration_minutes, 'frequency', pa.frequency,
                        'price_youth_cents', pa.price_youth_cents,
                        'price_adult_cents', pa.price_adult_cents
                      )
                    )
                    ORDER BY pa.day_of_week, pa.start_time
                  ) FROM page_agreements pa WHERE pa.student_user_id = ps.user_id),
                  '[]'::JSON
                )
                ELSE '[]'::JSON
              END
            )
            ORDER BY %I %s NULLS LAST, ps.display_name ASC, ps.user_id ASC
          ) FROM paginated_students ps),
        '[]'::JSON
      ),
      COALESCE((SELECT total_count FROM filtered_total), 0),
      $4,
      $5
    )
    $q$, v_sort_column, v_sort_direction, v_sort_column, v_sort_direction);
  ELSE
    v_query := format($q$
      WITH student_base AS (
        SELECT
          s.user_id, s.parent_name, s.parent_email, s.parent_phone_number,
          s.created_at, s.updated_at,
          p.email, p.first_name, p.last_name, p.phone_number, p.avatar_url, p.date_of_birth, p.display_name
        FROM students s
        INNER JOIN view_profiles_with_display_name p ON s.user_id = p.user_id
        WHERE (
          $7 IS TRUE
          OR s.user_id = $8
          OR (
            $9 IS NOT NULL
            AND private.teacher_has_student_link($9, s.user_id)
          )
        )
        AND (
          $1 IS NULL
          OR LOWER(p.email) LIKE $1
          OR LOWER(COALESCE(p.first_name, '')) LIKE $1
          OR LOWER(COALESCE(p.last_name, '')) LIKE $1
          OR LOWER(COALESCE(p.phone_number, '')) LIKE $1
          OR LOWER(p.display_name) LIKE $1
        )
        AND (
          $3 IS NULL
          OR EXISTS (
            SELECT 1 FROM lesson_agreements la
            WHERE la.student_user_id = s.user_id
              AND la.lesson_type_id = $3
              AND (
                $7 IS TRUE
                OR la.student_user_id = $8
                OR ($9 IS NOT NULL AND EXISTS (
                SELECT 1 FROM scheduled_classes cls_f
                WHERE cls_f.id = la.scheduled_class_id AND cls_f.teacher_user_id = $9
              ))
              )
          )
          OR EXISTS (
            SELECT 1 FROM trial_lessons tl
            WHERE tl.student_user_id = s.user_id
              AND tl.lesson_type_id = $3
              AND tl.cancelled_at IS NULL
              AND (
                $7 IS TRUE
                OR tl.student_user_id = $8
                OR ($9 IS NOT NULL AND tl.teacher_user_id = $9)
              )
          )
        )
      ),
      filtered_total AS (
        SELECT COUNT(*)::INT AS total_count FROM student_base
      ),
      paginated_students AS (
        SELECT sb.*, (SELECT total_count FROM filtered_total) AS total_count
        FROM student_base sb
        ORDER BY %I %s NULLS LAST, display_name ASC, user_id ASC
        LIMIT $4 OFFSET $5
      ),
      page_counts AS (
        SELECT
          la.student_user_id,
          COUNT(*) FILTER (WHERE la.is_active = TRUE)::INT AS active_count,
          COUNT(*)::INT AS agreements_count
        FROM lesson_agreements la
        INNER JOIN paginated_students ps ON la.student_user_id = ps.user_id
        WHERE (
          $7 IS TRUE
          OR la.student_user_id = $8
          OR ($9 IS NOT NULL AND EXISTS (
                SELECT 1 FROM scheduled_classes cls_f
                WHERE cls_f.id = la.scheduled_class_id AND cls_f.teacher_user_id = $9
              ))
        )
        GROUP BY la.student_user_id
      ),
      page_agreements AS (
        SELECT
          la.student_user_id, la.id AS agreement_id, cls.day_of_week, cls.start_time,
          la.start_date, la.end_date, la.is_active, la.notes, cls.duration_minutes,
          cls.frequency, la.price_youth_cents, la.price_adult_cents,
          lt.id AS lesson_type_id, lt.name AS lesson_type_name,
          lt.icon AS lesson_type_icon, lt.color AS lesson_type_color,
          tp.first_name AS teacher_first_name, tp.last_name AS teacher_last_name,
          tp.avatar_url AS teacher_avatar_url,
          tp.email AS teacher_email, tp.phone_number AS teacher_phone_number
        FROM lesson_agreements la
        INNER JOIN paginated_students ps ON la.student_user_id = ps.user_id
        INNER JOIN scheduled_classes cls ON cls.id = la.scheduled_class_id
        INNER JOIN teachers t ON cls.teacher_user_id = t.user_id
        INNER JOIN view_profiles_with_display_name tp ON t.user_id = tp.user_id
        INNER JOIN lesson_types lt ON la.lesson_type_id = lt.id
        WHERE $6 IS TRUE
          AND (
            $7 IS TRUE
            OR la.student_user_id = $8
            OR ($9 IS NOT NULL AND EXISTS (
                SELECT 1 FROM scheduled_classes cls_f
                WHERE cls_f.id = la.scheduled_class_id AND cls_f.teacher_user_id = $9
              ))
          )
      )
      SELECT private.pagination_envelope(
      COALESCE(
        (SELECT JSON_AGG(
            JSON_BUILD_OBJECT(
              'id', ps.user_id, 'user_id', ps.user_id,
              'parent_name', ps.parent_name, 'parent_email', ps.parent_email,
              'parent_phone_number', ps.parent_phone_number,
              'created_at', ps.created_at, 'updated_at', ps.updated_at,
              'active_agreements_count', COALESCE(pc.active_count, 0),
              'agreements_count', COALESCE(pc.agreements_count, 0),
              'profile', JSON_BUILD_OBJECT(
                'email', ps.email, 'first_name', ps.first_name, 'last_name', ps.last_name,
                'phone_number', ps.phone_number, 'avatar_url', ps.avatar_url,
                'date_of_birth', ps.date_of_birth
              ),
              'agreements', CASE
                WHEN $6 IS TRUE THEN COALESCE(
                  (SELECT JSON_AGG(
                    JSON_BUILD_OBJECT(
                      'id', pa.agreement_id, 'day_of_week', pa.day_of_week,
                      'start_time', pa.start_time, 'start_date', pa.start_date,
                      'end_date', pa.end_date, 'is_active', pa.is_active, 'notes', pa.notes,
                      'teacher', JSON_BUILD_OBJECT(
                        'first_name', pa.teacher_first_name, 'last_name', pa.teacher_last_name,
                        'avatar_url', pa.teacher_avatar_url,
                        'email', pa.teacher_email, 'phone_number', pa.teacher_phone_number
                      ),
                      'lesson_type', JSON_BUILD_OBJECT(
                        'id', pa.lesson_type_id, 'name', pa.lesson_type_name,
                        'icon', pa.lesson_type_icon, 'color', pa.lesson_type_color,
                        'duration_minutes', pa.duration_minutes, 'frequency', pa.frequency,
                        'price_youth_cents', pa.price_youth_cents,
                        'price_adult_cents', pa.price_adult_cents
                      )
                    )
                    ORDER BY pa.day_of_week, pa.start_time
                  ) FROM page_agreements pa WHERE pa.student_user_id = ps.user_id),
                  '[]'::JSON
                )
                ELSE '[]'::JSON
              END
            )
            ORDER BY %I %s NULLS LAST, ps.display_name ASC, ps.user_id ASC
          ) FROM paginated_students ps
          LEFT JOIN page_counts pc ON pc.student_user_id = ps.user_id),
        '[]'::JSON
      ),
      COALESCE((SELECT total_count FROM filtered_total), 0),
      $4,
      $5
    )
    $q$, v_sort_column, v_sort_direction, v_sort_column, v_sort_direction);
  END IF;

  EXECUTE v_query
  INTO v_result
  USING
    v_search_pattern,
    p_status,
    p_lesson_type_id,
    p_limit,
    p_offset,
    p_include_agreements,
    v_is_privileged,
    v_caller_id,
    v_teacher_id;
  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_students_paginated(integer, integer, text, text, uuid, text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_students_paginated(integer, integer, text, text, uuid, text, text, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_students_paginated(integer, integer, text, text, uuid, text, text, boolean) TO authenticated;

COMMENT ON FUNCTION get_students_paginated IS 'Get paginated students with profile and optional agreements. SECURITY DEFINER so list scans skip FORCE RLS; access matches students_select via is_privileged()/current_user_id()/private.teacher_has_student_link() in the query body. Verified by tests/rls/pagination/get_students_paginated.test.ts.';

CREATE OR REPLACE FUNCTION get_teachers_paginated(
  p_limit INT DEFAULT 20,
  p_offset INT DEFAULT 0,
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT 'all',
  p_lesson_type_id UUID DEFAULT NULL,
  p_sort_column TEXT DEFAULT 'name',
  p_sort_direction TEXT DEFAULT 'asc'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSON;
  v_search_pattern TEXT;
  v_sort_column TEXT;
  v_sort_direction TEXT;
  v_query TEXT;
  v_is_privileged BOOLEAN;
  v_caller_id UUID;
BEGIN
  v_sort_column := CASE p_sort_column
    WHEN 'name' THEN 'display_name'
    WHEN 'phone_number' THEN 'phone_number'
    WHEN 'status' THEN 'is_active'
    WHEN 'created_at' THEN 'created_at'
    ELSE 'display_name'
  END;

  v_sort_direction := private.pagination_sort_direction(p_sort_direction, 'ASC');

  v_search_pattern := private.pagination_search_pattern(p_search);

  v_is_privileged := public.is_privileged();
  v_caller_id := public.current_user_id();

  v_query := format($q$
    WITH teacher_base AS (
      SELECT
        t.user_id,
        t.bio,
        t.coc_issued_on,
        t.is_active,
        t.created_at,
        t.updated_at,
        p.email,
        p.first_name,
        p.last_name,
        p.phone_number,
        p.avatar_url,
        p.display_name
      FROM teachers t
      INNER JOIN view_profiles_with_display_name p ON t.user_id = p.user_id
      WHERE (
        $6 IS TRUE
        OR t.user_id = $7
        OR private.teacher_has_student_link(t.user_id, $7)
      )
      AND (
        $1 IS NULL
        OR LOWER(p.email) LIKE $1
        OR LOWER(COALESCE(p.first_name, '')) LIKE $1
        OR LOWER(COALESCE(p.last_name, '')) LIKE $1
        OR LOWER(COALESCE(p.phone_number, '')) LIKE $1
        OR LOWER(p.display_name) LIKE $1
      )
      AND (
        $2 = 'all'
        OR ($2 = 'active' AND t.is_active = TRUE)
        OR ($2 = 'inactive' AND t.is_active = FALSE)
      )
      AND (
        $3 IS NULL
        OR EXISTS (
          SELECT 1 FROM teacher_lesson_types tlt2
          WHERE tlt2.teacher_user_id = t.user_id
          AND tlt2.lesson_type_id = $3
        )
      )
    ),
    filtered_total AS (
      SELECT COUNT(*)::INT AS total_count FROM teacher_base
    ),
    paginated_teachers AS (
      SELECT
        tb.*,
        (SELECT total_count FROM filtered_total) AS total_count
      FROM teacher_base tb
      ORDER BY %I %s NULLS LAST, display_name ASC, user_id ASC
      LIMIT $4
      OFFSET $5
    ),
    teacher_lesson_types_data AS (
      SELECT
        tlt.teacher_user_id,
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'id', lt.id,
            'name', lt.name,
            'icon', lt.icon,
            'color', lt.color
          )
          ORDER BY lt.name
        ) AS lesson_types
      FROM teacher_lesson_types tlt
      INNER JOIN lesson_types lt ON tlt.lesson_type_id = lt.id
      INNER JOIN paginated_teachers pt ON tlt.teacher_user_id = pt.user_id
      GROUP BY tlt.teacher_user_id
    )
    SELECT private.pagination_envelope(
      COALESCE(
        (SELECT JSON_AGG(
          JSON_BUILD_OBJECT(
            'id', pt.user_id,
            'user_id', pt.user_id,
            'bio', pt.bio,
            'coc_issued_on', pt.coc_issued_on,
            'is_active', pt.is_active,
            'created_at', pt.created_at,
            'updated_at', pt.updated_at,
            'profile', JSON_BUILD_OBJECT(
              'email', pt.email,
              'first_name', pt.first_name,
              'last_name', pt.last_name,
              'phone_number', pt.phone_number,
              'avatar_url', pt.avatar_url
            ),
            'lesson_types', COALESCE(tlt.lesson_types, '[]'::JSON)
          )
          ORDER BY %I %s NULLS LAST, pt.display_name ASC, pt.user_id ASC
        ) FROM paginated_teachers pt
        LEFT JOIN teacher_lesson_types_data tlt ON tlt.teacher_user_id = pt.user_id),
        '[]'::JSON
      ),
      COALESCE((SELECT total_count FROM filtered_total), 0),
      $4,
      $5
    )
  $q$, v_sort_column, v_sort_direction, v_sort_column, v_sort_direction);

  EXECUTE v_query
  INTO v_result
  USING
    v_search_pattern,
    p_status,
    p_lesson_type_id,
    p_limit,
    p_offset,
    v_is_privileged,
    v_caller_id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_teachers_paginated(integer, integer, text, text, uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_teachers_paginated(integer, integer, text, text, uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_teachers_paginated(integer, integer, text, text, uuid, text, text) TO authenticated;

COMMENT ON FUNCTION get_teachers_paginated IS 'Get paginated teachers with profile and lesson types. SECURITY DEFINER so list scans skip FORCE RLS; access matches teachers_select via is_privileged()/current_user_id()/private.teacher_has_student_link() in the query body. Verified by tests/rls/pagination/get_teachers_paginated.test.ts.';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trial_lessons TO authenticated;
REVOKE ALL ON TABLE public.trial_lessons FROM anon;

-- =============================================================================
-- get_signup_requests_paginated
-- =============================================================================
-- SECURITY DEFINER list for signup-requests / trial-lessons pages. Access matches
-- canLoadSignupRequestsPage (privileged all views; teacher only p_view=trials
-- for own non-cancelled trials) — stricter than lesson_signup_requests_select.
-- Verified by tests/rls/pagination/get_signup_requests_paginated.test.ts.
CREATE OR REPLACE FUNCTION public.get_signup_requests_paginated(
  p_limit INT DEFAULT 20,
  p_offset INT DEFAULT 0,
  p_search TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_view TEXT DEFAULT 'all',
  p_sort_column TEXT DEFAULT NULL,
  p_sort_direction TEXT DEFAULT 'desc'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_result JSON;
  v_search_pattern TEXT;
  v_sort_direction TEXT;
  v_order_by TEXT;
  v_query TEXT;
  v_is_privileged BOOLEAN;
  v_teacher_id UUID;
  v_view TEXT;
  v_sort_key TEXT;
  v_trial_join TEXT;
  v_access_sql TEXT;
  v_status_sql TEXT;
  v_search_sql TEXT;
BEGIN
  v_is_privileged := public.is_privileged();
  v_teacher_id := private.get_teacher_user_id(public.current_user_id());
  v_view := CASE WHEN lower(COALESCE(p_view, 'all')) = 'trials' THEN 'trials' ELSE 'all' END;

  IF NOT v_is_privileged AND NOT (v_teacher_id IS NOT NULL AND v_view = 'trials') THEN
    RETURN private.pagination_envelope('[]'::JSON, 0, p_limit, p_offset);
  END IF;

  v_sort_direction := private.pagination_sort_direction(p_sort_direction, 'DESC');

  v_sort_key := CASE
    WHEN p_sort_column = 'created_at' THEN 'created_at'
    WHEN p_sort_column = 'trial_scheduled_date' THEN 'trial_scheduled_date'
    WHEN v_view = 'trials' THEN 'trial_scheduled_date'
    ELSE 'created_at'
  END;

  IF v_sort_key = 'trial_scheduled_date' THEN
    v_order_by := format(
      'sb.trial_scheduled_date %s NULLS LAST, sb.trial_scheduled_start_time ASC, sb.created_at DESC, sb.id ASC',
      v_sort_direction
    );
  ELSE
    v_order_by := format('sb.created_at %s, sb.id ASC', v_sort_direction);
  END IF;

  v_search_pattern := private.pagination_search_pattern(p_search);

  IF v_view = 'trials' THEN
    v_trial_join := 'INNER JOIN public.trial_lessons tl ON tl.signup_request_id = lsr.id AND tl.cancelled_at IS NULL';
  ELSE
    v_trial_join := 'LEFT JOIN public.trial_lessons tl ON tl.signup_request_id = lsr.id AND tl.cancelled_at IS NULL';
  END IF;

  IF v_is_privileged THEN
    v_access_sql := 'TRUE';
  ELSE
    v_access_sql := format('tl.teacher_user_id = %L', v_teacher_id);
  END IF;

  IF p_status IS NULL OR btrim(p_status) = '' OR lower(p_status) = 'all' THEN
    v_status_sql := 'TRUE';
  ELSIF lower(p_status) = 'open' THEN
    v_status_sql := $status$lsr.status::text IN ('pending', 'trial_scheduled', 'trial_given', 'agreement_requested')$status$;
  ELSE
    v_status_sql := format('lsr.status::text = %L', p_status);
  END IF;

  IF v_search_pattern IS NULL THEN
    v_search_sql := 'TRUE';
  ELSIF v_is_privileged THEN
    v_search_sql := $search$
      lower(lsr.first_name) LIKE $1
      OR lower(lsr.last_name) LIKE $1
      OR lower(lsr.first_name || ' ' || lsr.last_name) LIKE $1
      OR lower(lsr.email) LIKE $1
      OR lower(lt.name) LIKE $1
      OR lower(COALESCE(tp.first_name, '')) LIKE $1
      OR lower(COALESCE(tp.last_name, '')) LIKE $1
      OR lower(COALESCE(tp.first_name || ' ' || tp.last_name, '')) LIKE $1
      OR lower(COALESCE(tp.email, '')) LIKE $1
      OR lower(COALESCE(tp.display_name, '')) LIKE $1
    $search$;
  ELSE
    v_search_sql := $search$
      lower(lsr.first_name) LIKE $1
      OR lower(lsr.last_name) LIKE $1
      OR lower(lsr.first_name || ' ' || lsr.last_name) LIKE $1
      OR lower(lsr.email) LIKE $1
      OR lower(lt.name) LIKE $1
    $search$;
  END IF;

  v_query := format($q$
    WITH signup_base AS (
      SELECT
        lsr.id,
        lsr.lesson_type_id,
        lsr.lesson_form_id,
        lsr.lesson_form_option_id,
        lsr.scheduled_class_id,
        lsr.first_name,
        lsr.last_name,
        lsr.email,
        lsr.phone_number,
        lsr.date_of_birth,
        lsr.parent_name,
        lsr.parent_email,
        lsr.parent_phone_number,
        lsr.notes,
        lsr.status,
        lsr.student_decision_at,
        lsr.created_agreement_id,
        lsr.signup_source,
        lsr.processed_by,
        lsr.processed_at,
        lsr.created_at,
        lsr.updated_at,
        lsr.created_by,
        lsr.updated_by,
        lt.id AS lesson_type_rel_id,
        lt.name AS lesson_type_name,
        lf.id AS lesson_form_rel_id,
        lf.name AS lesson_form_name,
        sc.id AS scheduled_class_rel_id,
        tl.scheduled_date AS trial_scheduled_date,
        tl.scheduled_start_time AS trial_scheduled_start_time
      FROM public.lesson_signup_requests lsr
      INNER JOIN public.lesson_types lt ON lt.id = lsr.lesson_type_id
      LEFT JOIN public.lesson_forms lf ON lf.id = lsr.lesson_form_id
      LEFT JOIN public.scheduled_classes sc ON sc.id = lsr.scheduled_class_id
      %s
      LEFT JOIN public.view_profiles_with_display_name tp ON tp.user_id = tl.teacher_user_id
      WHERE (%s)
        AND (%s)
        AND (%s)
    ),
    filtered_total AS (
      SELECT COUNT(*)::INT AS total_count FROM signup_base
    ),
    paginated AS (
      SELECT sb.*, (SELECT total_count FROM filtered_total) AS total_count
      FROM signup_base sb
      ORDER BY %s
      LIMIT $2
      OFFSET $3
    )
    SELECT private.pagination_envelope(
      COALESCE(
        (
          SELECT JSON_AGG(row_json ORDER BY ord)
          FROM (
            SELECT
              JSON_BUILD_OBJECT(
                'id', p.id,
                'lesson_type_id', p.lesson_type_id,
                'lesson_form_id', p.lesson_form_id,
                'lesson_form_option_id', p.lesson_form_option_id,
                'scheduled_class_id', p.scheduled_class_id,
                'first_name', p.first_name,
                'last_name', p.last_name,
                'email', p.email,
                'phone_number', p.phone_number,
                'date_of_birth', p.date_of_birth,
                'parent_name', p.parent_name,
                'parent_email', p.parent_email,
                'parent_phone_number', p.parent_phone_number,
                'notes', p.notes,
                'status', p.status,
                'student_decision_at', p.student_decision_at,
                'created_agreement_id', p.created_agreement_id,
                'signup_source', p.signup_source,
                'processed_by', p.processed_by,
                'processed_at', p.processed_at,
                'created_at', p.created_at,
                'updated_at', p.updated_at,
                'created_by', p.created_by,
                'updated_by', p.updated_by,
                'lesson_types', CASE
                  WHEN p.lesson_type_rel_id IS NULL THEN NULL
                  ELSE JSON_BUILD_OBJECT(
                    'id', p.lesson_type_rel_id,
                    'name', p.lesson_type_name,
                    'lesson_form_name', p.lesson_form_name
                  )
                END,
                'scheduled_classes', CASE
                  WHEN p.scheduled_class_rel_id IS NULL THEN NULL
                  ELSE JSON_BUILD_OBJECT(
                    'id', p.scheduled_class_rel_id
                  )
                END
              ) AS row_json,
              p.ord
            FROM (
              SELECT p0.*, row_number() OVER () AS ord
              FROM paginated p0
            ) p
          ) ordered_rows
        ),
        '[]'::JSON
      ),
      COALESCE((SELECT total_count FROM filtered_total), 0),
      $2,
      $3
    )
  $q$, v_trial_join, v_access_sql, v_status_sql, v_search_sql, v_order_by);

  EXECUTE v_query
  INTO v_result
  USING v_search_pattern, p_limit, p_offset;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_signup_requests_paginated(integer, integer, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_signup_requests_paginated(integer, integer, text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_signup_requests_paginated(integer, integer, text, text, text, text, text) TO authenticated;

COMMENT ON FUNCTION public.get_signup_requests_paginated IS
  'Paginated lesson signup requests for signup-requests / trial-lessons pages. SECURITY DEFINER; access matches canLoadSignupRequestsPage. Verified by tests/rls/pagination/get_signup_requests_paginated.test.ts.';
