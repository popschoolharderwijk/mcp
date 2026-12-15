CREATE TABLE public.stripe_checkout_invitations (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	lesson_agreement_id uuid NOT NULL REFERENCES public.lesson_agreements(id) ON DELETE CASCADE,
	recipient_email text NOT NULL,
	sent_by uuid,
	sent_at timestamptz NOT NULL DEFAULT now(),
	created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_stripe_checkout_invitations_agreement
	ON public.stripe_checkout_invitations(lesson_agreement_id, sent_at DESC);

ALTER TABLE public.stripe_checkout_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_checkout_invitations FORCE ROW LEVEL SECURITY;

CREATE POLICY stripe_checkout_invitations_select ON public.stripe_checkout_invitations
	FOR SELECT TO authenticated
	USING (
		is_privileged()
		OR EXISTS (
			SELECT 1 FROM public.lesson_agreements la
			WHERE la.id = stripe_checkout_invitations.lesson_agreement_id
			  AND la.student_user_id = current_user_id()
		)
	);

GRANT SELECT ON public.stripe_checkout_invitations TO authenticated;
REVOKE ALL ON TABLE public.stripe_checkout_invitations FROM anon;

-- Latest invitation + profile/parent fields for many agreements in one POST body.
-- SECURITY INVOKER: RLS on invitations, agreements, profiles, and students still applies.
CREATE OR REPLACE FUNCTION public.get_awaiting_mandate_side_data(
	p_lesson_agreement_ids uuid[]
)
RETURNS TABLE (
	lesson_agreement_id uuid,
	student_user_id uuid,
	first_name text,
	last_name text,
	profile_email text,
	avatar_url text,
	parent_email text,
	invite_sent_at timestamptz,
	invite_recipient_email text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
	SELECT
		la.id AS lesson_agreement_id,
		la.student_user_id,
		p.first_name,
		p.last_name,
		p.email AS profile_email,
		p.avatar_url,
		s.parent_email,
		inv.sent_at AS invite_sent_at,
		inv.recipient_email AS invite_recipient_email
	FROM public.lesson_agreements la
	LEFT JOIN public.profiles p ON p.user_id = la.student_user_id
	LEFT JOIN public.students s ON s.user_id = la.student_user_id
	LEFT JOIN LATERAL (
		SELECT i.sent_at, i.recipient_email
		FROM public.stripe_checkout_invitations i
		WHERE i.lesson_agreement_id = la.id
		ORDER BY i.sent_at DESC
		LIMIT 1
	) inv ON true
	WHERE la.id = ANY (COALESCE(p_lesson_agreement_ids, ARRAY[]::uuid[]));
$$;

REVOKE ALL ON FUNCTION public.get_awaiting_mandate_side_data(uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_awaiting_mandate_side_data(uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_awaiting_mandate_side_data(uuid[]) TO authenticated;
ALTER FUNCTION public.get_awaiting_mandate_side_data(uuid[]) OWNER TO postgres;
