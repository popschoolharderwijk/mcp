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

-- Students cannot SELECT teacher_availability (RLS). This view exposes linked teachers'
-- availability + room name for /my-trial location, same relationship gate as assigned_teacher_display.
CREATE OR REPLACE VIEW public.assigned_teacher_availability_display
WITH (security_invoker = false) AS
SELECT
	ta.teacher_user_id,
	ta.day_of_week,
	ta.start_time,
	ta.end_time,
	r.name AS room_name
FROM public.teacher_availability ta
LEFT JOIN public.rooms r ON r.id = ta.room_id
WHERE private.teacher_has_student_link(ta.teacher_user_id, public.current_user_id());

GRANT SELECT ON public.assigned_teacher_availability_display TO authenticated;
REVOKE ALL ON TABLE public.assigned_teacher_availability_display FROM anon;

COMMENT ON VIEW public.assigned_teacher_availability_display IS
	'Availability slots (day, time, room name) for teachers linked to the caller via agreement or active trial.';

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
