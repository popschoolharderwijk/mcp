-- ============================================================================
-- Trial lessons table
-- ============================================================================
CREATE TYPE public.trial_lesson_status AS ENUM (
  'scheduled',
  'given',
  'cancelled',
  'agreement_requested',
  'agreement_declined',
  'agreement_created'
);

CREATE TABLE public.trial_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  signup_request_id uuid REFERENCES public.lesson_signup_requests(id) ON DELETE SET NULL,
  student_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  teacher_user_id uuid NOT NULL REFERENCES public.teachers(user_id) ON DELETE RESTRICT,
  lesson_type_id uuid NOT NULL REFERENCES public.lesson_types(id) ON DELETE RESTRICT,
  lesson_type_option_id uuid REFERENCES public.lesson_type_options(id) ON DELETE SET NULL,
  scheduled_date date NOT NULL,
  scheduled_start_time time NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
  agenda_event_id uuid REFERENCES public.agenda_events(id) ON DELETE SET NULL,
  status public.trial_lesson_status NOT NULL DEFAULT 'scheduled',
  student_decision_at timestamptz,
  admin_processed_at timestamptz,
  admin_processed_by uuid REFERENCES auth.users(id),
  created_agreement_id uuid REFERENCES public.lesson_agreements(id) ON DELETE SET NULL,
  notes text
);

CREATE INDEX idx_trial_lessons_student ON public.trial_lessons(student_user_id);
CREATE INDEX idx_trial_lessons_teacher ON public.trial_lessons(teacher_user_id);
CREATE INDEX idx_trial_lessons_status ON public.trial_lessons(status);
CREATE INDEX idx_trial_lessons_signup ON public.trial_lessons(signup_request_id);
CREATE INDEX idx_trial_lessons_agenda_event ON public.trial_lessons(agenda_event_id);
CREATE INDEX idx_trial_lessons_admin_processed_by ON public.trial_lessons(admin_processed_by);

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

-- Privileged: any column (+ cancel side-effects). Assigned teacher: schedule or scheduled → given.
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

-- Status rules: given ← scheduled (teacher) or any prior status (privileged; off-system lessons);
-- cancelled ← any prior status (privileged only; clears agenda_event_id here, hard-delete in AFTER trigger);
-- student decision statuses via submit_trial_decision. Assigned teacher otherwise limited to schedule columns.
-- No JWT (service_role / seeds) counts as privileged so edge can link agenda_event_id.
CREATE OR REPLACE FUNCTION public.enforce_trial_lesson_nonprivileged_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_privileged boolean := public.is_privileged() OR auth.uid() IS NULL;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status IN ('agreement_requested', 'agreement_declined')
     AND OLD.status IN ('scheduled', 'given')
     AND auth.uid() IS NOT NULL
     AND auth.uid() = OLD.student_user_id
  THEN
    IF NEW.student_user_id IS DISTINCT FROM OLD.student_user_id
       OR NEW.teacher_user_id IS DISTINCT FROM OLD.teacher_user_id
       OR NEW.lesson_type_id IS DISTINCT FROM OLD.lesson_type_id
       OR NEW.lesson_type_option_id IS DISTINCT FROM OLD.lesson_type_option_id
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.signup_request_id IS DISTINCT FROM OLD.signup_request_id
       OR NEW.agenda_event_id IS DISTINCT FROM OLD.agenda_event_id
       OR NEW.admin_processed_at IS DISTINCT FROM OLD.admin_processed_at
       OR NEW.admin_processed_by IS DISTINCT FROM OLD.admin_processed_by
       OR NEW.created_agreement_id IS DISTINCT FROM OLD.created_agreement_id
    THEN
      RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
    END IF;
    NEW.student_decision_at := coalesce(NEW.student_decision_at, now());
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'given' THEN
      IF OLD.status IS DISTINCT FROM 'scheduled' AND NOT v_privileged THEN
        RAISE EXCEPTION 'invalid_status_transition' USING DETAIL = OLD.status::text;
      END IF;
      NEW.admin_processed_at := now();
      NEW.admin_processed_by := auth.uid();
    ELSIF NEW.status = 'cancelled' THEN
      IF NOT v_privileged THEN
        RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
      END IF;
      NEW.admin_processed_at := now();
      NEW.admin_processed_by := auth.uid();
      -- Clear FK before AFTER trigger deletes the event (avoids ON DELETE SET NULL re-updating this row).
      NEW.agenda_event_id := NULL;
    ELSIF NOT v_privileged THEN
      RAISE EXCEPTION 'invalid_status_transition' USING DETAIL = OLD.status::text;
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
     OR NEW.student_decision_at IS DISTINCT FROM OLD.student_decision_at
     OR NEW.created_agreement_id IS DISTINCT FROM OLD.created_agreement_id
  THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status IS DISTINCT FROM 'scheduled' OR NEW.status IS DISTINCT FROM 'given' THEN
      RAISE EXCEPTION 'invalid_status_transition' USING DETAIL = OLD.status::text;
    END IF;
  ELSIF NEW.admin_processed_at IS DISTINCT FROM OLD.admin_processed_at
     OR NEW.admin_processed_by IS DISTINCT FROM OLD.admin_processed_by THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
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

-- Hard-delete linked agenda events after cancel. Runs after agenda_event_id is already NULL so
-- agenda_events ON DELETE SET NULL does not re-touch this trial_lessons row mid-UPDATE.
CREATE OR REPLACE FUNCTION public.delete_agenda_events_for_cancelled_trial()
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
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_agenda_events_for_cancelled_trial() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_agenda_events_for_cancelled_trial() FROM anon;
REVOKE EXECUTE ON FUNCTION public.delete_agenda_events_for_cancelled_trial() FROM authenticated;

CREATE TRIGGER trg_delete_agenda_events_for_cancelled_trial
  AFTER UPDATE OF status ON public.trial_lessons
  FOR EACH ROW
  WHEN (NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled')
  EXECUTE FUNCTION public.delete_agenda_events_for_cancelled_trial();

CREATE POLICY trial_lessons_delete_staff ON public.trial_lessons
  FOR DELETE TO authenticated
  USING (public.is_privileged());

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
-- RPC: student submits trial decision (confirm | decline)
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
  v_new_status public.trial_lesson_status;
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

  IF v_trial.status NOT IN ('scheduled', 'given') THEN
    RAISE EXCEPTION 'Trial cannot be decided in current status' USING ERRCODE = '22023';
  END IF;

  v_new_status := CASE
    WHEN p_decision = 'confirm' THEN 'agreement_requested'::public.trial_lesson_status
    ELSE 'agreement_declined'::public.trial_lesson_status
  END;

  UPDATE public.trial_lessons
  SET status = v_new_status,
      student_decision_at = now()
  WHERE id = p_trial_id
  RETURNING * INTO v_trial;

  RETURN v_trial;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_trial_decision(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_trial_decision(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_trial_decision(uuid, text) TO authenticated;

COMMENT ON TABLE public.trial_lessons IS 'Trial lessons (proeflessen) — optional step between signup and lesson agreement.';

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
      AND tl.status IS DISTINCT FROM 'cancelled'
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
