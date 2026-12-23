-- =============================================================================
-- LESSON TYPES (SUBJECT) + LESSON FORMS + OPTIONS + SUBJECT LINKS
-- =============================================================================
-- lesson_types is the subject (Gitaar, Drums, Zang). Capacity, billing, event
-- mode, and signup/empty-class policy live on school-wide lesson_forms.
-- Duration/frequency/tariffs live on lesson_form_options.
-- lesson_type_lesson_forms opts a subject into a form.
-- =============================================================================

-- =============================================================================
-- SECTION 1: TYPES
-- =============================================================================

CREATE TYPE public.lesson_frequency AS ENUM ('daily', 'weekly', 'biweekly', 'monthly');
CREATE TYPE public.lesson_form_payment_mode AS ENUM ('subscription', 'one_off');
CREATE TYPE public.lesson_form_event_mode AS ENUM ('recurring', 'fixed_series');
CREATE TYPE public.empty_class_policy AS ENUM ('keep', 'close');
CREATE TYPE public.lesson_form_signup_policy AS ENUM ('join_class', 'staff_assigned');

-- =============================================================================
-- SECTION 2: TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.lesson_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT NOT NULL CHECK (length(icon) > 0),
  color TEXT NOT NULL CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  cost_center TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true
);

SELECT public.apply_audit_trail('public.lesson_types');

CREATE INDEX IF NOT EXISTS idx_lesson_types_is_active ON public.lesson_types(is_active);

CREATE TABLE IF NOT EXISTS public.lesson_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
  payment_mode public.lesson_form_payment_mode NOT NULL,
  min_participants INTEGER NOT NULL CHECK (min_participants >= 1),
  max_participants INTEGER NOT NULL CHECK (max_participants >= 1),
  event_mode public.lesson_form_event_mode NOT NULL,
  series_lesson_count INTEGER CHECK (series_lesson_count IS NULL OR series_lesson_count > 0),
  empty_class_policy public.empty_class_policy NOT NULL,
  signup_policy public.lesson_form_signup_policy NOT NULL,
  min_age NUMERIC(4,1) CHECK (min_age IS NULL OR min_age >= 0),
  max_age NUMERIC(4,1) CHECK (max_age IS NULL OR max_age >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT lesson_forms_min_max_participants CHECK (min_participants <= max_participants),
  CONSTRAINT lesson_forms_age_range CHECK (
    min_age IS NULL OR max_age IS NULL OR min_age <= max_age
  ),
  CONSTRAINT lesson_forms_fixed_series_count CHECK (
    (event_mode = 'fixed_series' AND series_lesson_count IS NOT NULL)
    OR (event_mode = 'recurring' AND series_lesson_count IS NULL)
  ),
  CONSTRAINT lesson_forms_series_policies CHECK (
    (
      payment_mode = 'one_off'
      AND event_mode = 'fixed_series'
      AND empty_class_policy = 'keep'
      AND signup_policy = 'join_class'
    )
    OR (
      (payment_mode <> 'one_off' OR event_mode <> 'fixed_series')
      AND empty_class_policy = 'close'
      AND signup_policy = 'staff_assigned'
    )
  )
);

SELECT public.apply_audit_trail('public.lesson_forms');

CREATE INDEX IF NOT EXISTS idx_lesson_forms_is_active ON public.lesson_forms(is_active);

CREATE TABLE IF NOT EXISTS public.lesson_form_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_form_id UUID NOT NULL REFERENCES public.lesson_forms(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  frequency public.lesson_frequency NOT NULL,
  price_youth_cents INTEGER NOT NULL CHECK (price_youth_cents >= 0),
  price_adult_cents INTEGER NOT NULL CHECK (price_adult_cents >= 0)
);

SELECT public.apply_audit_trail('public.lesson_form_options');

CREATE INDEX IF NOT EXISTS idx_lesson_form_options_lesson_form_id
  ON public.lesson_form_options(lesson_form_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_lesson_form_options_unique_duration_frequency
ON public.lesson_form_options(lesson_form_id, duration_minutes, frequency);

CREATE TABLE IF NOT EXISTS public.lesson_type_lesson_forms (
  lesson_type_id UUID NOT NULL REFERENCES public.lesson_types(id) ON DELETE CASCADE,
  lesson_form_id UUID NOT NULL REFERENCES public.lesson_forms(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY (lesson_type_id, lesson_form_id)
);

SELECT public.apply_audit_trail('public.lesson_type_lesson_forms');

CREATE INDEX IF NOT EXISTS idx_lesson_type_lesson_forms_lesson_form_id
  ON public.lesson_type_lesson_forms(lesson_form_id);
CREATE INDEX IF NOT EXISTS idx_lesson_type_lesson_forms_is_active
  ON public.lesson_type_lesson_forms(is_active);

-- =============================================================================
-- SECTION 3: ENABLE RLS
-- =============================================================================

ALTER TABLE public.lesson_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_types FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lesson_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_forms FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lesson_form_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_form_options FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lesson_type_lesson_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_type_lesson_forms FORCE ROW LEVEL SECURITY;

-- =============================================================================
-- SECTION 4: RLS POLICIES
-- =============================================================================

CREATE POLICY lesson_types_select_all
ON public.lesson_types FOR SELECT TO authenticated
USING (true);

CREATE POLICY lesson_types_select_active_public
ON public.lesson_types FOR SELECT TO anon
USING (is_active = true);

CREATE POLICY lesson_types_insert_admin
ON public.lesson_types FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_types_update_admin
ON public.lesson_types FOR UPDATE TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_types_delete_admin
ON public.lesson_types FOR DELETE TO authenticated
USING (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_forms_select_all
ON public.lesson_forms FOR SELECT TO authenticated
USING (true);

CREATE POLICY lesson_forms_select_active_public
ON public.lesson_forms FOR SELECT TO anon
USING (is_active = true);

CREATE POLICY lesson_forms_insert_admin
ON public.lesson_forms FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_forms_update_admin
ON public.lesson_forms FOR UPDATE TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_forms_delete_admin
ON public.lesson_forms FOR DELETE TO authenticated
USING (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_form_options_select_all
ON public.lesson_form_options FOR SELECT TO authenticated
USING (true);

CREATE POLICY lesson_form_options_select_active_public
ON public.lesson_form_options FOR SELECT TO anon
USING (
  EXISTS (
    SELECT 1
    FROM public.lesson_forms lf
    WHERE lf.id = lesson_form_id
      AND lf.is_active = true
  )
);

CREATE POLICY lesson_form_options_insert_admin
ON public.lesson_form_options FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_form_options_update_admin
ON public.lesson_form_options FOR UPDATE TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_form_options_delete_admin
ON public.lesson_form_options FOR DELETE TO authenticated
USING (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_type_lesson_forms_select_all
ON public.lesson_type_lesson_forms FOR SELECT TO authenticated
USING (true);

CREATE POLICY lesson_type_lesson_forms_select_active_public
ON public.lesson_type_lesson_forms FOR SELECT TO anon
USING (
  is_active = true
  AND EXISTS (
    SELECT 1 FROM public.lesson_types lt
    WHERE lt.id = lesson_type_id AND lt.is_active = true
  )
  AND EXISTS (
    SELECT 1 FROM public.lesson_forms lf
    WHERE lf.id = lesson_form_id AND lf.is_active = true
  )
);

CREATE POLICY lesson_type_lesson_forms_insert_admin
ON public.lesson_type_lesson_forms FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_type_lesson_forms_update_admin
ON public.lesson_type_lesson_forms FOR UPDATE TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY lesson_type_lesson_forms_delete_admin
ON public.lesson_type_lesson_forms FOR DELETE TO authenticated
USING (public.is_admin() OR public.is_site_admin());

-- =============================================================================
-- SECTION 5: TRIGGERS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.check_lesson_type_has_no_agreements()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.lesson_agreements
    WHERE lesson_type_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot delete lesson type: there are existing lesson agreements using this lesson type'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN OLD;
END;
$$;

ALTER FUNCTION public.check_lesson_type_has_no_agreements() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.check_lesson_type_has_no_agreements() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_lesson_type_has_no_agreements() FROM anon;
REVOKE EXECUTE ON FUNCTION public.check_lesson_type_has_no_agreements() FROM authenticated;

CREATE TRIGGER check_lesson_type_has_no_agreements_trigger
BEFORE DELETE ON public.lesson_types
FOR EACH ROW
EXECUTE FUNCTION public.check_lesson_type_has_no_agreements();

CREATE OR REPLACE FUNCTION public.lesson_forms_apply_series_policies()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.payment_mode = 'one_off' AND NEW.event_mode = 'fixed_series' THEN
    NEW.empty_class_policy := 'keep';
    NEW.signup_policy := 'join_class';
  ELSE
    NEW.empty_class_policy := 'close';
    NEW.signup_policy := 'staff_assigned';
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.lesson_forms_apply_series_policies() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.lesson_forms_apply_series_policies() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lesson_forms_apply_series_policies() FROM anon;
REVOKE EXECUTE ON FUNCTION public.lesson_forms_apply_series_policies() FROM authenticated;

CREATE TRIGGER lesson_forms_apply_series_policies_trigger
BEFORE INSERT OR UPDATE ON public.lesson_forms
FOR EACH ROW
EXECUTE FUNCTION public.lesson_forms_apply_series_policies();

-- =============================================================================
-- SECTION 6: PERMISSIONS
-- =============================================================================

GRANT SELECT ON public.lesson_types TO anon;
GRANT SELECT ON public.lesson_forms TO anon;
GRANT SELECT ON public.lesson_form_options TO anon;
GRANT SELECT ON public.lesson_type_lesson_forms TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_types TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_forms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_form_options TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_type_lesson_forms TO authenticated;
GRANT ALL ON public.lesson_types TO service_role;
GRANT ALL ON public.lesson_forms TO service_role;
GRANT ALL ON public.lesson_form_options TO service_role;
GRANT ALL ON public.lesson_type_lesson_forms TO service_role;
