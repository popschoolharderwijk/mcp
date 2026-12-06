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
  lesson_type_option_id uuid REFERENCES public.lesson_type_options(id) ON DELETE SET NULL,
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
    student_user_id = public.current_user_id()
    OR teacher_user_id = private.get_teacher_user_id(public.current_user_id())
    OR public.is_privileged()
  );

CREATE POLICY trial_lessons_insert_staff ON public.trial_lessons
  FOR INSERT TO authenticated
  WITH CHECK (public.is_privileged());

-- Privileged: any column (+ cancel side-effects). Assigned teacher: schedule columns or given_at while active.
CREATE POLICY trial_lessons_update ON public.trial_lessons
  FOR UPDATE TO authenticated
  USING (
    public.is_privileged()
    OR teacher_user_id = public.current_user_id()
  )
  WITH CHECK (
    public.is_privileged()
    OR teacher_user_id = public.current_user_id()
  );

-- Teacher may edit schedule fields or set given_at while cancelled_at/given_at are still null.
-- Only privileged may set cancelled_at (clears agenda_event_id here; hard-delete in AFTER trigger).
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
    IF NOT v_privileged THEN
      RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
    END IF;
    IF NEW.cancelled_at IS NOT NULL THEN
      -- Clear FK before AFTER trigger deletes the event (avoids ON DELETE SET NULL re-updating this row).
      NEW.agenda_event_id := NULL;
    END IF;
  END IF;

  IF v_privileged THEN
    RETURN NEW;
  END IF;

  IF NEW.student_user_id IS DISTINCT FROM OLD.student_user_id
     OR NEW.teacher_user_id IS DISTINCT FROM OLD.teacher_user_id
     OR NEW.lesson_type_id IS DISTINCT FROM OLD.lesson_type_id
     OR NEW.lesson_type_option_id IS DISTINCT FROM OLD.lesson_type_option_id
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

-- When given_at is set, move linked signup to trial_given (from trial_scheduled).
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
  WHEN (NEW.given_at IS NOT NULL AND OLD.given_at IS NULL AND NEW.cancelled_at IS NULL)
  EXECUTE FUNCTION public.sync_signup_status_on_trial_given();

-- Hard-delete linked agenda events after cancel, then reset signup status to pending when still in trial phase.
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
     AND status IN ('trial_scheduled', 'trial_given', 'agreement_requested', 'agreement_declined');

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

-- Students linked via trial_lessons can read their signup request status (extends email-match policy).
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
        AND tl.student_user_id = current_user_id()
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
  IF NEW.source_type = 'lesson_agreement'::public.agenda_event_source_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.lesson_agreements WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'source_id % does not exist in lesson_agreements', NEW.source_id;
    END IF;
  ELSIF NEW.source_type = 'project'::public.agenda_event_source_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.projects WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'source_id % does not exist in projects', NEW.source_id;
    END IF;
  ELSIF NEW.source_type = 'lesson_group'::public.agenda_event_source_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.lesson_groups WHERE id = NEW.source_id) THEN
      RAISE EXCEPTION 'source_id % does not exist in lesson_groups', NEW.source_id;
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

  IF p_decision NOT IN ('confirm', 'decline') THEN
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

  IF v_signup_status IS NULL OR v_signup_status NOT IN ('trial_scheduled', 'trial_given') THEN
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

-- Name/avatar only for teachers assigned via agreement or active trial.
-- security_invoker=false: owner reads profiles; WHERE enforces caller relationship.
CREATE OR REPLACE VIEW public.assigned_teacher_display
WITH (security_invoker = false) AS
SELECT
  p.user_id,
  p.first_name,
  p.last_name,
  p.avatar_url
FROM public.profiles p
WHERE
  EXISTS (
    SELECT 1
    FROM public.teachers t
    INNER JOIN public.lesson_agreements la ON la.teacher_user_id = t.user_id
    WHERE t.user_id = p.user_id
      AND la.student_user_id = public.current_user_id()
  )
  OR EXISTS (
    SELECT 1
    FROM public.trial_lessons tl
    WHERE tl.teacher_user_id = p.user_id
      AND tl.student_user_id = public.current_user_id()
      AND tl.cancelled_at IS NULL
  );

GRANT SELECT ON public.assigned_teacher_display TO authenticated;
REVOKE ALL ON TABLE public.assigned_teacher_display FROM anon;

COMMENT ON VIEW public.assigned_teacher_display IS
  'Display-only teacher fields (name/avatar) for the caller''s agreement or non-cancelled trial teachers. No email/phone.';

-- Teacher→student profiles SELECT only. Students read teacher name/avatar via assigned_teacher_display.
DROP POLICY IF EXISTS profiles_select ON public.profiles;

CREATE POLICY profiles_select
ON public.profiles FOR SELECT TO authenticated
USING (
  public.current_user_id() = user_id
  OR public.is_privileged()
  OR EXISTS (
    SELECT 1 FROM public.lesson_agreements la
    WHERE la.student_user_id = profiles.user_id
      AND la.teacher_user_id = private.get_teacher_user_id(public.current_user_id())
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trial_lessons TO authenticated;
REVOKE ALL ON TABLE public.trial_lessons FROM anon;
