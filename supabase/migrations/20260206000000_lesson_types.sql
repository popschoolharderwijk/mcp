-- =============================================================================
-- LESSON TYPES (SUBJECT) + OFFERINGS + OFFERING OPTIONS
-- =============================================================================
-- lesson_types is the subject (Gitaar, Drums, Zang). Capacity, billing, and
-- event mode live on offerings. Duration/frequency/tariffs live on offering_options.
-- =============================================================================

-- =============================================================================
-- SECTION 1: TYPES
-- =============================================================================

CREATE TYPE public.lesson_frequency AS ENUM ('daily', 'weekly', 'biweekly', 'monthly');
CREATE TYPE public.offering_payment_mode AS ENUM ('subscription', 'one_off');
CREATE TYPE public.offering_event_mode AS ENUM ('recurring', 'fixed_series');
CREATE TYPE public.empty_class_policy AS ENUM ('keep', 'close');
CREATE TYPE public.offering_signup_policy AS ENUM ('join_class', 'staff_assigned');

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

CREATE TABLE IF NOT EXISTS public.offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_type_id UUID NOT NULL REFERENCES public.lesson_types(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  payment_mode public.offering_payment_mode NOT NULL,
  min_participants INTEGER NOT NULL CHECK (min_participants >= 1),
  max_participants INTEGER NOT NULL CHECK (max_participants >= 1),
  event_mode public.offering_event_mode NOT NULL,
  series_lesson_count INTEGER CHECK (series_lesson_count IS NULL OR series_lesson_count > 0),
  empty_class_policy public.empty_class_policy NOT NULL,
  signup_policy public.offering_signup_policy NOT NULL,
  min_age NUMERIC(4,1) CHECK (min_age IS NULL OR min_age >= 0),
  max_age NUMERIC(4,1) CHECK (max_age IS NULL OR max_age >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT offerings_min_max_participants CHECK (min_participants <= max_participants),
  CONSTRAINT offerings_age_range CHECK (
    min_age IS NULL OR max_age IS NULL OR min_age <= max_age
  ),
  CONSTRAINT offerings_fixed_series_count CHECK (
    (event_mode = 'fixed_series' AND series_lesson_count IS NOT NULL)
    OR (event_mode = 'recurring' AND series_lesson_count IS NULL)
  ),
  CONSTRAINT offerings_lesson_type_name_unique UNIQUE (lesson_type_id, name)
);

SELECT public.apply_audit_trail('public.offerings');

CREATE INDEX IF NOT EXISTS idx_offerings_lesson_type_id ON public.offerings(lesson_type_id);
CREATE INDEX IF NOT EXISTS idx_offerings_is_active ON public.offerings(is_active);

CREATE TABLE IF NOT EXISTS public.offering_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offering_id UUID NOT NULL REFERENCES public.offerings(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  frequency public.lesson_frequency NOT NULL,
  price_youth_cents INTEGER NOT NULL CHECK (price_youth_cents >= 0),
  price_adult_cents INTEGER NOT NULL CHECK (price_adult_cents >= 0)
);

SELECT public.apply_audit_trail('public.offering_options');

CREATE INDEX IF NOT EXISTS idx_offering_options_offering_id ON public.offering_options(offering_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_offering_options_unique_duration_frequency
ON public.offering_options(offering_id, duration_minutes, frequency);

-- =============================================================================
-- SECTION 3: ENABLE RLS
-- =============================================================================

ALTER TABLE public.lesson_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_types FORCE ROW LEVEL SECURITY;

ALTER TABLE public.offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offerings FORCE ROW LEVEL SECURITY;

ALTER TABLE public.offering_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offering_options FORCE ROW LEVEL SECURITY;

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

CREATE POLICY offerings_select_all
ON public.offerings FOR SELECT TO authenticated
USING (true);

CREATE POLICY offerings_select_active_public
ON public.offerings FOR SELECT TO anon
USING (
  is_active = true
  AND EXISTS (
    SELECT 1 FROM public.lesson_types lt
    WHERE lt.id = lesson_type_id AND lt.is_active = true
  )
);

CREATE POLICY offerings_insert_admin
ON public.offerings FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY offerings_update_admin
ON public.offerings FOR UPDATE TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY offerings_delete_admin
ON public.offerings FOR DELETE TO authenticated
USING (public.is_admin() OR public.is_site_admin());

CREATE POLICY offering_options_select_all
ON public.offering_options FOR SELECT TO authenticated
USING (true);

CREATE POLICY offering_options_select_active_public
ON public.offering_options FOR SELECT TO anon
USING (
  EXISTS (
    SELECT 1
    FROM public.offerings o
    JOIN public.lesson_types lt ON lt.id = o.lesson_type_id
    WHERE o.id = offering_id
      AND o.is_active = true
      AND lt.is_active = true
  )
);

CREATE POLICY offering_options_insert_admin
ON public.offering_options FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY offering_options_update_admin
ON public.offering_options FOR UPDATE TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY offering_options_delete_admin
ON public.offering_options FOR DELETE TO authenticated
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

-- =============================================================================
-- SECTION 6: PERMISSIONS
-- =============================================================================

GRANT SELECT ON public.lesson_types TO anon;
GRANT SELECT ON public.offerings TO anon;
GRANT SELECT ON public.offering_options TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lesson_types TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offerings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offering_options TO authenticated;
GRANT ALL ON public.lesson_types TO service_role;
GRANT ALL ON public.offerings TO service_role;
GRANT ALL ON public.offering_options TO service_role;
