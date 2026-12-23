-- =============================================================================
-- SCHEDULED CLASSES + LESSON AGREEMENTS
-- =============================================================================
-- A scheduled class is one teacher slot with seats. Each seated student has an
-- agreement. Teacher, timetable, and frozen lesson-form option live on the class.
-- =============================================================================

CREATE TYPE public.class_status AS ENUM ('forming', 'active', 'underfilled', 'closed');

-- Age in years as a numeric value (supports 0.5 / 1.5 audience bounds).
CREATE OR REPLACE FUNCTION private.age_years_on(p_dob date, p_on date)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_dob IS NULL OR p_on IS NULL THEN NULL
    ELSE EXTRACT(EPOCH FROM age(p_on, p_dob)) / (365.25 * 24 * 60 * 60)
  END;
$$;

REVOKE ALL ON FUNCTION private.age_years_on(date, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.age_years_on(date, date) FROM anon, authenticated;
ALTER FUNCTION private.age_years_on(date, date) OWNER TO postgres;

-- min inclusive; integer max covers the full year (age < max+1); fractional max is exact.
CREATE OR REPLACE FUNCTION private.age_in_audience_range(
  p_age numeric,
  p_min_age numeric,
  p_max_age numeric
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT
    p_age IS NOT NULL
    AND (p_min_age IS NULL OR p_age >= p_min_age)
    AND (
      p_max_age IS NULL
      OR (
        CASE
          WHEN p_max_age = trunc(p_max_age) THEN p_age < p_max_age + 1
          ELSE p_age <= p_max_age
        END
      )
    );
$$;

REVOKE ALL ON FUNCTION private.age_in_audience_range(numeric, numeric, numeric) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.age_in_audience_range(numeric, numeric, numeric) FROM anon, authenticated;
ALTER FUNCTION private.age_in_audience_range(numeric, numeric, numeric) OWNER TO postgres;

-- =============================================================================
-- SECTION 1: SCHEDULED CLASSES
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.scheduled_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_type_id UUID NOT NULL REFERENCES public.lesson_types(id),
  lesson_form_id UUID NOT NULL REFERENCES public.lesson_forms(id),
  lesson_form_option_id UUID NOT NULL REFERENCES public.lesson_form_options(id),
  teacher_user_id UUID NOT NULL REFERENCES public.teachers(user_id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  start_time TIME NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  frequency public.lesson_frequency NOT NULL,
  price_youth_cents INTEGER NOT NULL CHECK (price_youth_cents >= 0),
  price_adult_cents INTEGER NOT NULL CHECK (price_adult_cents >= 0),
  series_lesson_count INTEGER CHECK (series_lesson_count IS NULL OR series_lesson_count > 0),
  start_date DATE NOT NULL,
  end_date DATE,
  class_status public.class_status NOT NULL DEFAULT 'forming',
  empty_class_policy public.empty_class_policy NOT NULL,
  min_age NUMERIC(4,1) CHECK (min_age IS NULL OR min_age >= 0),
  max_age NUMERIC(4,1) CHECK (max_age IS NULL OR max_age >= 0),
  min_participants INTEGER NOT NULL CHECK (min_participants >= 1),
  max_participants INTEGER NOT NULL CHECK (max_participants >= 1),
  CONSTRAINT scheduled_classes_end_date_check CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT scheduled_classes_min_max_participants CHECK (min_participants <= max_participants),
  CONSTRAINT scheduled_classes_age_range CHECK (
    min_age IS NULL OR max_age IS NULL OR min_age <= max_age
  )
);

SELECT public.apply_audit_trail('public.scheduled_classes');

CREATE INDEX IF NOT EXISTS idx_scheduled_classes_teacher_user_id
  ON public.scheduled_classes(teacher_user_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_classes_lesson_form_id
  ON public.scheduled_classes(lesson_form_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_classes_lesson_type_id
  ON public.scheduled_classes(lesson_type_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_classes_status
  ON public.scheduled_classes(class_status);
CREATE INDEX IF NOT EXISTS idx_scheduled_classes_teacher_slot
  ON public.scheduled_classes(teacher_user_id, day_of_week, start_time);

CREATE OR REPLACE FUNCTION public.scheduled_classes_enforce_catalog()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_form public.lesson_forms%ROWTYPE;
  v_option public.lesson_form_options%ROWTYPE;
  v_link_active boolean;
BEGIN
  SELECT * INTO v_form FROM public.lesson_forms WHERE id = NEW.lesson_form_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown lesson form %', NEW.lesson_form_id USING ERRCODE = 'check_violation';
  END IF;

  SELECT ltlf.is_active INTO v_link_active
  FROM public.lesson_type_lesson_forms ltlf
  WHERE ltlf.lesson_type_id = NEW.lesson_type_id
    AND ltlf.lesson_form_id = NEW.lesson_form_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lesson form is not linked to this lesson type'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' AND (v_link_active IS DISTINCT FROM true OR v_form.is_active IS DISTINCT FROM true) THEN
    RAISE EXCEPTION 'Lesson form link must be active to create a class'
      USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO v_option FROM public.lesson_form_options WHERE id = NEW.lesson_form_option_id;
  IF NOT FOUND OR v_option.lesson_form_id IS DISTINCT FROM NEW.lesson_form_id THEN
    RAISE EXCEPTION 'lesson_form_option_id must belong to the class lesson form'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.teacher_lesson_types tlt
    WHERE tlt.teacher_user_id = NEW.teacher_user_id
      AND tlt.lesson_type_id = NEW.lesson_type_id
  ) THEN
    RAISE EXCEPTION 'Teacher is not linked to this lesson type'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Class may tighten the lesson-form age range; it may not widen past the form.
  IF v_form.min_age IS NOT NULL AND (NEW.min_age IS NULL OR NEW.min_age < v_form.min_age) THEN
    RAISE EXCEPTION 'Class min_age may not be below the lesson form min_age'
      USING ERRCODE = 'check_violation';
  END IF;
  IF v_form.max_age IS NOT NULL AND (NEW.max_age IS NULL OR NEW.max_age > v_form.max_age) THEN
    RAISE EXCEPTION 'Class max_age may not exceed the lesson form max_age'
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'INSERT' OR NEW.lesson_form_option_id IS DISTINCT FROM OLD.lesson_form_option_id THEN
    NEW.duration_minutes := v_option.duration_minutes;
    NEW.frequency := v_option.frequency;
    NEW.price_youth_cents := v_option.price_youth_cents;
    NEW.price_adult_cents := v_option.price_adult_cents;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.lesson_form_id IS DISTINCT FROM OLD.lesson_form_id THEN
    NEW.empty_class_policy := v_form.empty_class_policy;
    NEW.min_participants := v_form.min_participants;
    NEW.max_participants := v_form.max_participants;
    NEW.series_lesson_count := v_form.series_lesson_count;
    IF NEW.min_age IS NULL THEN
      NEW.min_age := v_form.min_age;
    END IF;
    IF NEW.max_age IS NULL THEN
      NEW.max_age := v_form.max_age;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.scheduled_classes_enforce_catalog() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.scheduled_classes_enforce_catalog() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.scheduled_classes_enforce_catalog() FROM anon;
REVOKE EXECUTE ON FUNCTION public.scheduled_classes_enforce_catalog() FROM authenticated;

CREATE TRIGGER scheduled_classes_enforce_catalog_trigger
BEFORE INSERT OR UPDATE ON public.scheduled_classes
FOR EACH ROW
EXECUTE FUNCTION public.scheduled_classes_enforce_catalog();

-- =============================================================================
-- SECTION 2: LESSON AGREEMENTS
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.lesson_agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scheduled_class_id UUID NOT NULL REFERENCES public.scheduled_classes(id),
  lesson_type_id UUID NOT NULL REFERENCES public.lesson_types(id),
  lesson_form_option_id UUID NOT NULL REFERENCES public.lesson_form_options(id),
  price_youth_cents INTEGER NOT NULL CHECK (price_youth_cents >= 0),
  price_adult_cents INTEGER NOT NULL CHECK (price_adult_cents >= 0),
  start_date DATE NOT NULL,
  end_date DATE,
  commitment_end DATE,
  cancellation_requested_at TIMESTAMPTZ,
  cancellation_effective_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  signup_source TEXT,
  CONSTRAINT lesson_agreements_end_date_check CHECK (end_date IS NULL OR end_date >= start_date)
);

COMMENT ON COLUMN public.lesson_agreements.commitment_end IS
  'End of the first commitment period (start + N months, rounded to month end).';
COMMENT ON COLUMN public.lesson_agreements.cancellation_requested_at IS
  'When privileged staff requested cancellation; null if never cancelled.';
COMMENT ON COLUMN public.lesson_agreements.cancellation_effective_date IS
  'Effective last day of the agreement after cancellation (matches end_date when cancelled).';

SELECT public.apply_audit_trail('public.lesson_agreements');

CREATE INDEX IF NOT EXISTS idx_lesson_agreements_student_user_id ON public.lesson_agreements(student_user_id);
CREATE INDEX IF NOT EXISTS idx_lesson_agreements_scheduled_class_id ON public.lesson_agreements(scheduled_class_id);
CREATE INDEX IF NOT EXISTS idx_lesson_agreements_lesson_type_id ON public.lesson_agreements(lesson_type_id);
CREATE INDEX IF NOT EXISTS idx_lesson_agreements_is_active ON public.lesson_agreements(is_active);
CREATE INDEX IF NOT EXISTS idx_lesson_agreements_student_user_id_is_active
  ON public.lesson_agreements (student_user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_lesson_agreements_created_at
  ON public.lesson_agreements (created_at DESC);

-- Peak concurrent seats that have not yet ended. Sequential seats on one class do not stack.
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
  boundaries AS (
    SELECT CURRENT_DATE AS occurrence_date
    UNION
    SELECT ranges.start_date
    FROM ranges
    WHERE ranges.start_date >= CURRENT_DATE
  )
  SELECT COALESCE(MAX(day_count.cnt), 0)::integer
  FROM (
    SELECT COUNT(*)::integer AS cnt
    FROM boundaries
    JOIN ranges ON ranges.start_date <= boundaries.occurrence_date
      AND ranges.end_date >= boundaries.occurrence_date
    GROUP BY boundaries.occurrence_date
  ) AS day_count;
$$;

ALTER FUNCTION private.scheduled_class_peak_seats(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION private.scheduled_class_peak_seats(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.scheduled_class_peak_seats(uuid) FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_teacher_not_own_student()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_teacher_user_id UUID;
BEGIN
  SELECT teacher_user_id INTO v_teacher_user_id
  FROM public.scheduled_classes
  WHERE id = NEW.scheduled_class_id;

  IF v_teacher_user_id = NEW.student_user_id THEN
    RAISE EXCEPTION 'A teacher cannot be their own student'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.check_teacher_not_own_student() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.check_teacher_not_own_student() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_teacher_not_own_student() FROM anon;
REVOKE EXECUTE ON FUNCTION public.check_teacher_not_own_student() FROM authenticated;

CREATE TRIGGER check_teacher_not_own_student_trigger
BEFORE INSERT OR UPDATE ON public.lesson_agreements
FOR EACH ROW
EXECUTE FUNCTION public.check_teacher_not_own_student();

CREATE OR REPLACE FUNCTION public.lesson_agreements_enforce_class_seat()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_class public.scheduled_classes%ROWTYPE;
  v_dob date;
  v_age numeric;
  v_overlap integer;
  v_range_start date;
  v_range_end date;
BEGIN
  SELECT * INTO v_class
  FROM public.scheduled_classes
  WHERE id = NEW.scheduled_class_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown scheduled class %', NEW.scheduled_class_id
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_class.class_status = 'closed' THEN
    RAISE EXCEPTION 'Cannot seat a student on a closed class'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.lesson_type_id := v_class.lesson_type_id;
  NEW.lesson_form_option_id := v_class.lesson_form_option_id;
  NEW.price_youth_cents := v_class.price_youth_cents;
  NEW.price_adult_cents := v_class.price_adult_cents;

  IF v_class.class_status IN ('forming', 'active') AND NEW.start_date < v_class.start_date THEN
    NEW.start_date := v_class.start_date;
  END IF;

  IF v_class.min_age IS NOT NULL OR v_class.max_age IS NOT NULL THEN
    SELECT date_of_birth INTO v_dob FROM public.profiles WHERE user_id = NEW.student_user_id;
    v_age := private.age_years_on(v_dob, COALESCE(NEW.start_date, CURRENT_DATE));
    IF NOT private.age_in_audience_range(v_age, v_class.min_age, v_class.max_age) THEN
      RAISE EXCEPTION 'Student age is outside the class audience range'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  v_range_start := NEW.start_date;
  v_range_end := COALESCE(NEW.end_date, DATE '9999-12-31');

  -- Same student may not hold two overlapping agreements on the same class.
  IF EXISTS (
    SELECT 1
    FROM public.lesson_agreements la
    WHERE la.scheduled_class_id = NEW.scheduled_class_id
      AND la.student_user_id = NEW.student_user_id
      AND la.id IS DISTINCT FROM NEW.id
      AND la.start_date <= v_range_end
      AND COALESCE(la.end_date, DATE '9999-12-31') >= v_range_start
  ) THEN
    RAISE EXCEPTION 'Student already has an overlapping agreement on this class'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Capacity is the peak number of agreements whose dates overlap on a calendar day.
  SELECT COALESCE(MAX(day_count.cnt), 0) INTO v_overlap
  FROM (
    SELECT COUNT(*)::integer AS cnt
    FROM (
      SELECT v_range_start AS occurrence_date
      UNION
      SELECT la.start_date
      FROM public.lesson_agreements la
      WHERE la.scheduled_class_id = NEW.scheduled_class_id
        AND la.id IS DISTINCT FROM NEW.id
        AND la.start_date BETWEEN v_range_start AND v_range_end
    ) AS boundaries
    JOIN public.lesson_agreements la
      ON la.scheduled_class_id = NEW.scheduled_class_id
     AND la.id IS DISTINCT FROM NEW.id
     AND la.start_date <= boundaries.occurrence_date
     AND COALESCE(la.end_date, DATE '9999-12-31') >= boundaries.occurrence_date
    GROUP BY boundaries.occurrence_date
  ) AS day_count;

  IF v_overlap + 1 > v_class.max_participants THEN
    RAISE EXCEPTION 'Class is full on %', v_range_start
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.lesson_agreements_enforce_class_seat() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.lesson_agreements_enforce_class_seat() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lesson_agreements_enforce_class_seat() FROM anon;
REVOKE EXECUTE ON FUNCTION public.lesson_agreements_enforce_class_seat() FROM authenticated;

CREATE TRIGGER lesson_agreements_enforce_class_seat_trigger
BEFORE INSERT OR UPDATE ON public.lesson_agreements
FOR EACH ROW
EXECUTE FUNCTION public.lesson_agreements_enforce_class_seat();

CREATE OR REPLACE FUNCTION public.scheduled_classes_refresh_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_class_id uuid;
  v_class public.scheduled_classes%ROWTYPE;
  v_seats integer;
BEGIN
  v_class_id := COALESCE(NEW.scheduled_class_id, OLD.scheduled_class_id);
  SELECT * INTO v_class FROM public.scheduled_classes WHERE id = v_class_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  v_seats := private.scheduled_class_peak_seats(v_class_id);

  IF v_class.empty_class_policy = 'close' AND v_seats = 0 THEN
    UPDATE public.scheduled_classes SET class_status = 'closed' WHERE id = v_class_id;
  ELSIF v_class.class_status = 'active' AND v_seats < v_class.min_participants THEN
    UPDATE public.scheduled_classes SET class_status = 'underfilled' WHERE id = v_class_id;
  ELSIF v_class.class_status = 'underfilled' AND v_seats >= v_class.min_participants THEN
    UPDATE public.scheduled_classes SET class_status = 'active' WHERE id = v_class_id;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

ALTER FUNCTION public.scheduled_classes_refresh_status() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.scheduled_classes_refresh_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.scheduled_classes_refresh_status() FROM anon;
REVOKE EXECUTE ON FUNCTION public.scheduled_classes_refresh_status() FROM authenticated;

CREATE TRIGGER scheduled_classes_refresh_status_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.lesson_agreements
FOR EACH ROW
EXECUTE FUNCTION public.scheduled_classes_refresh_status();

CREATE OR REPLACE FUNCTION public.scheduled_classes_sync_forming_start()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF NEW.class_status = 'active' AND OLD.class_status = 'forming' THEN
    UPDATE public.lesson_agreements
    SET start_date = NEW.start_date
    WHERE scheduled_class_id = NEW.id
      AND COALESCE(end_date, DATE '9999-12-31') >= NEW.start_date
      AND start_date IS DISTINCT FROM NEW.start_date;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.scheduled_classes_sync_forming_start() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.scheduled_classes_sync_forming_start() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.scheduled_classes_sync_forming_start() FROM anon;
REVOKE EXECUTE ON FUNCTION public.scheduled_classes_sync_forming_start() FROM authenticated;

CREATE TRIGGER scheduled_classes_sync_forming_start_trigger
AFTER UPDATE OF class_status, start_date ON public.scheduled_classes
FOR EACH ROW
EXECUTE FUNCTION public.scheduled_classes_sync_forming_start();

-- =============================================================================
-- SECTION 3: ENABLE RLS
-- =============================================================================

ALTER TABLE public.scheduled_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_classes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lesson_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_agreements FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- SECTION 4: RLS POLICIES
-- =============================================================================
-- Cross-table SELECT checks use helpers with row_security off. A policy that
-- reads the peer table would re-enter that table's SELECT policy and recurse.

CREATE OR REPLACE FUNCTION private.student_has_agreement_on_class(
  _scheduled_class_id uuid,
  _student_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.lesson_agreements
    WHERE scheduled_class_id = _scheduled_class_id
      AND student_user_id = _student_user_id
  );
$$;

REVOKE ALL ON FUNCTION private.student_has_agreement_on_class(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.student_has_agreement_on_class(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.student_has_agreement_on_class(uuid, uuid) TO authenticated;
ALTER FUNCTION private.student_has_agreement_on_class(uuid, uuid) OWNER TO postgres;

CREATE OR REPLACE FUNCTION private.teacher_owns_scheduled_class(
  _scheduled_class_id uuid,
  _teacher_user_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT _teacher_user_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.scheduled_classes
      WHERE id = _scheduled_class_id
        AND teacher_user_id = _teacher_user_id
    );
$$;

REVOKE ALL ON FUNCTION private.teacher_owns_scheduled_class(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.teacher_owns_scheduled_class(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION private.teacher_owns_scheduled_class(uuid, uuid) TO authenticated;
ALTER FUNCTION private.teacher_owns_scheduled_class(uuid, uuid) OWNER TO postgres;

CREATE POLICY scheduled_classes_select
ON public.scheduled_classes FOR SELECT TO authenticated
USING (
  public.is_privileged()
  OR teacher_user_id = private.get_teacher_user_id(public.current_user_id())
  OR private.student_has_agreement_on_class(id, public.current_user_id())
);

CREATE POLICY scheduled_classes_insert_staff
ON public.scheduled_classes FOR INSERT TO authenticated
WITH CHECK (public.is_privileged());

CREATE POLICY scheduled_classes_update_staff
ON public.scheduled_classes FOR UPDATE TO authenticated
USING (public.is_privileged())
WITH CHECK (public.is_privileged());

CREATE POLICY scheduled_classes_delete_staff
ON public.scheduled_classes FOR DELETE TO authenticated
USING (public.is_privileged());

CREATE POLICY lesson_agreements_select
ON public.lesson_agreements FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(student_user_id)
  OR private.teacher_owns_scheduled_class(
    scheduled_class_id,
    private.get_teacher_user_id(public.current_user_id())
  )
);

CREATE POLICY lesson_agreements_insert_staff
ON public.lesson_agreements FOR INSERT TO authenticated
WITH CHECK (public.is_privileged());

CREATE POLICY lesson_agreements_update_staff
ON public.lesson_agreements FOR UPDATE TO authenticated
USING (public.is_privileged())
WITH CHECK (public.is_privileged());

CREATE POLICY lesson_agreements_delete_staff
ON public.lesson_agreements FOR DELETE TO authenticated
USING (public.is_privileged());

-- =============================================================================
-- SECTION 4.5: RESTRICT DELETE ON teacher_lesson_types
-- =============================================================================

CREATE OR REPLACE FUNCTION public.check_teacher_lesson_type_has_no_agreements()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.scheduled_classes
    WHERE teacher_user_id = OLD.teacher_user_id
      AND lesson_type_id = OLD.lesson_type_id
  ) THEN
    RAISE EXCEPTION 'Cannot remove lesson type from teacher: there are existing scheduled classes using this teacher and lesson type combination'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN OLD;
END;
$$;

ALTER FUNCTION public.check_teacher_lesson_type_has_no_agreements() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.check_teacher_lesson_type_has_no_agreements() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_teacher_lesson_type_has_no_agreements() FROM anon;
REVOKE EXECUTE ON FUNCTION public.check_teacher_lesson_type_has_no_agreements() FROM authenticated;

CREATE TRIGGER check_teacher_lesson_type_has_no_agreements_trigger
BEFORE DELETE ON public.teacher_lesson_types
FOR EACH ROW
EXECUTE FUNCTION public.check_teacher_lesson_type_has_no_agreements();

DROP POLICY IF EXISTS students_select ON public.students;

CREATE POLICY students_select
ON public.students FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(user_id)
  OR EXISTS (
    SELECT 1
    FROM public.lesson_agreements la
    WHERE la.student_user_id = students.user_id
      AND private.teacher_owns_scheduled_class(
        la.scheduled_class_id,
        private.get_teacher_user_id(public.current_user_id())
      )
  )
);

DROP POLICY IF EXISTS teachers_select ON public.teachers;

CREATE POLICY teachers_select
ON public.teachers FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(user_id)
  OR EXISTS (
    SELECT 1
    FROM public.lesson_agreements la
    WHERE la.student_user_id = public.current_user_id()
      AND private.teacher_owns_scheduled_class(la.scheduled_class_id, teachers.user_id)
  )
);

DROP POLICY IF EXISTS profiles_select ON public.profiles;

CREATE POLICY profiles_select
ON public.profiles FOR SELECT TO authenticated
USING (
  public.is_self_or_privileged(user_id)
  OR EXISTS (
    SELECT 1
    FROM public.lesson_agreements la
    WHERE la.student_user_id = profiles.user_id
      AND private.teacher_owns_scheduled_class(
        la.scheduled_class_id,
        private.get_teacher_user_id(public.current_user_id())
      )
  )
);

-- =============================================================================
-- SECTION 5: HELPER FUNCTIONS FOR AUTOMATIC STUDENT MANAGEMENT
-- =============================================================================

CREATE OR REPLACE FUNCTION public.ensure_student_exists(_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF public.current_user_id() IS NOT NULL
     AND public.current_user_id() IS DISTINCT FROM _user_id
     AND NOT public.is_privileged() THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  INSERT INTO public.students (user_id)
  VALUES (_user_id)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_student_exists(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ensure_student_exists(UUID) FROM anon;
REVOKE EXECUTE ON FUNCTION public.ensure_student_exists(UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_student_exists(UUID) TO service_role;
ALTER FUNCTION public.ensure_student_exists(UUID) OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.trigger_ensure_student_on_agreement_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  PERFORM public.ensure_student_exists(NEW.student_user_id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_ensure_student_on_agreement_insert() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trigger_ensure_student_on_agreement_insert() FROM anon;
REVOKE EXECUTE ON FUNCTION public.trigger_ensure_student_on_agreement_insert() FROM authenticated;
ALTER FUNCTION public.trigger_ensure_student_on_agreement_insert() OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.cleanup_student_if_no_agreements(_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF public.current_user_id() IS NOT NULL
     AND public.current_user_id() IS DISTINCT FROM _user_id
     AND NOT public.is_privileged() THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.lesson_agreements
    WHERE student_user_id = _user_id
  ) THEN
    RETURN;
  END IF;

  DELETE FROM public.students
  WHERE user_id = _user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_student_if_no_agreements(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cleanup_student_if_no_agreements(UUID) FROM anon;
REVOKE EXECUTE ON FUNCTION public.cleanup_student_if_no_agreements(UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_student_if_no_agreements(UUID) TO service_role;
ALTER FUNCTION public.cleanup_student_if_no_agreements(UUID) OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.get_student_status(_user_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM public.lesson_agreements
      WHERE student_user_id = _user_id
        AND is_active = true
    ) THEN 'active'
    ELSE 'inactive'
  END;
$$;

REVOKE ALL ON FUNCTION public.get_student_status(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_student_status(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_student_status(UUID) TO authenticated;
ALTER FUNCTION public.get_student_status(UUID) OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.trigger_cleanup_student_on_agreement_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  PERFORM public.cleanup_student_if_no_agreements(OLD.student_user_id);
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_cleanup_student_on_agreement_delete() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trigger_cleanup_student_on_agreement_delete() FROM anon;
REVOKE EXECUTE ON FUNCTION public.trigger_cleanup_student_on_agreement_delete() FROM authenticated;
ALTER FUNCTION public.trigger_cleanup_student_on_agreement_delete() OWNER TO postgres;

CREATE TRIGGER ensure_student_on_agreement_insert
BEFORE INSERT ON public.lesson_agreements
FOR EACH ROW
EXECUTE FUNCTION public.trigger_ensure_student_on_agreement_insert();

CREATE TRIGGER cleanup_student_on_agreement_delete
AFTER DELETE ON public.lesson_agreements
FOR EACH ROW
EXECUTE FUNCTION public.trigger_cleanup_student_on_agreement_delete();

CREATE OR REPLACE FUNCTION public.lesson_forms_sync_class_empty_policy()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  UPDATE public.scheduled_classes
  SET empty_class_policy = NEW.empty_class_policy
  WHERE lesson_form_id = NEW.id
    AND empty_class_policy IS DISTINCT FROM NEW.empty_class_policy;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.lesson_forms_sync_class_empty_policy() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.lesson_forms_sync_class_empty_policy() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lesson_forms_sync_class_empty_policy() FROM anon;
REVOKE EXECUTE ON FUNCTION public.lesson_forms_sync_class_empty_policy() FROM authenticated;

CREATE TRIGGER lesson_forms_sync_class_empty_policy_trigger
AFTER UPDATE OF empty_class_policy ON public.lesson_forms
FOR EACH ROW
EXECUTE FUNCTION public.lesson_forms_sync_class_empty_policy();

-- =============================================================================
-- SECTION 7: PERMISSIONS
-- =============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduled_classes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_agreements TO authenticated;
GRANT ALL ON public.scheduled_classes TO service_role;
GRANT ALL ON public.lesson_agreements TO service_role;

REVOKE ALL ON TABLE public.scheduled_classes FROM anon;
REVOKE ALL ON TABLE public.lesson_agreements FROM anon;
