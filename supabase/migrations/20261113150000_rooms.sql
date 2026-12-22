-- Rooms. Logged-in users can read rooms (a lesson can name any room).
-- Writes stay with admin and site admin. Anonymous roles have no access.

CREATE TYPE public.room_visibility AS ENUM ('public', 'internal', 'hidden');

CREATE TABLE public.rooms (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	name text NOT NULL,
	description text,
	notes text,
	image_url text,
	facilities text[] NOT NULL DEFAULT '{}',
	max_capacity integer NOT NULL DEFAULT 10 CHECK (max_capacity > 0),
	is_active boolean NOT NULL DEFAULT true,
	color text NOT NULL DEFAULT '#cccccc' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
	visibility public.room_visibility NOT NULL DEFAULT 'public',
	categories text[] NOT NULL DEFAULT '{}'
);

SELECT public.apply_audit_trail('public.rooms');

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms FORCE ROW LEVEL SECURITY;

CREATE POLICY rooms_select_authenticated
ON public.rooms
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY rooms_insert_admin
ON public.rooms
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY rooms_update_admin
ON public.rooms
FOR UPDATE
TO authenticated
USING (public.is_admin() OR public.is_site_admin())
WITH CHECK (public.is_admin() OR public.is_site_admin());

CREATE POLICY rooms_delete_admin
ON public.rooms
FOR DELETE
TO authenticated
USING (public.is_admin() OR public.is_site_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms TO authenticated;
GRANT ALL ON public.rooms TO service_role;
REVOKE ALL ON TABLE public.rooms FROM anon;

-- Optional room on a teacher availability slot (lesson location for that window).
ALTER TABLE public.teacher_availability
	ADD COLUMN room_id uuid REFERENCES public.rooms (id) ON DELETE SET NULL;

CREATE INDEX teacher_availability_room_id_idx ON public.teacher_availability (room_id);

ALTER TABLE public.scheduled_classes
	ADD COLUMN room_id uuid REFERENCES public.rooms (id) ON DELETE SET NULL;

CREATE INDEX scheduled_classes_room_id_idx ON public.scheduled_classes (room_id);

ALTER TABLE public.trial_lessons
	ADD COLUMN room_id uuid REFERENCES public.rooms (id) ON DELETE SET NULL;

CREATE INDEX trial_lessons_room_id_idx ON public.trial_lessons (room_id);

CREATE OR REPLACE FUNCTION public.scheduled_classes_enforce_room_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
  v_capacity integer;
BEGIN
  IF NEW.room_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT max_capacity INTO v_capacity FROM public.rooms WHERE id = NEW.room_id;
  IF v_capacity IS NULL THEN
    RAISE EXCEPTION 'Unknown room %', NEW.room_id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.max_participants > v_capacity THEN
    RAISE EXCEPTION 'Class max_participants exceeds room capacity'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.scheduled_classes_enforce_room_capacity() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.scheduled_classes_enforce_room_capacity() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.scheduled_classes_enforce_room_capacity() FROM anon;
REVOKE EXECUTE ON FUNCTION public.scheduled_classes_enforce_room_capacity() FROM authenticated;

CREATE TRIGGER scheduled_classes_enforce_room_capacity_trigger
BEFORE INSERT OR UPDATE OF room_id, max_participants ON public.scheduled_classes
FOR EACH ROW
EXECUTE FUNCTION public.scheduled_classes_enforce_room_capacity();


-- Linked students may read their teachers' availability (for /my-trial room labels).
-- rooms are already SELECT-able by authenticated; no security-definer view needed.
DROP POLICY IF EXISTS teacher_availability_select ON public.teacher_availability;
CREATE POLICY teacher_availability_select
ON public.teacher_availability FOR SELECT TO authenticated
USING (
	teacher_user_id = private.get_teacher_user_id(public.current_user_id())
	OR public.is_privileged()
	OR private.teacher_has_student_link(teacher_user_id, public.current_user_id())
);

-- Customized agreement mails stay as stored. Only the default day-and-time line gains a room line.
UPDATE public.email_templates
SET body_markdown = replace(
	body_markdown,
	'- **Dag & tijd:** {{dag}} om {{tijd}}',
	'- **Dag & tijd:** {{dag}} om {{tijd}}' || E'\n- **Lokaal:** {{lokaal}}'
)
WHERE event_key IN ('agreement_created_teacher', 'agreement_created')
	AND body_markdown NOT LIKE '%{{lokaal}}%'
	AND body_markdown LIKE '%- **Dag & tijd:** {{dag}} om {{tijd}}%';
