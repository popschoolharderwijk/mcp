-- Stripe/billing: stripe_customers, subscriptions, subscription_invoices,
-- one-off agreement payments, and agreement Stripe linkage.

-- Add Stripe linkage columns on lesson_agreements
ALTER TABLE public.lesson_agreements
  ADD COLUMN IF NOT EXISTS stripe_price_id text,
  ADD COLUMN IF NOT EXISTS stripe_schedule_id text;

-- ============================================================
-- stripe_customers: 1 customer per user
-- ============================================================
CREATE TABLE public.stripe_customers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_customer_id text NOT NULL UNIQUE
);

ALTER TABLE public.stripe_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_customers FORCE ROW LEVEL SECURITY;

CREATE POLICY "stripe_customers_select"
  ON public.stripe_customers FOR SELECT
  TO authenticated
  USING (public.is_self_or_privileged(user_id));

SELECT public.apply_audit_trail('public.stripe_customers'::regclass);

GRANT SELECT ON public.stripe_customers TO authenticated;
GRANT ALL ON public.stripe_customers TO service_role;
REVOKE ALL ON TABLE public.stripe_customers FROM anon;

-- ============================================================
-- subscriptions: 1 row per Stripe subscription, linked to lesson_agreement
-- Teachers must not see billing; students see own; privileged see all.
-- ============================================================
CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_agreement_id uuid NOT NULL REFERENCES public.lesson_agreements(id) ON DELETE CASCADE,
  stripe_customer_id text NOT NULL,
  stripe_subscription_id text,
  stripe_price_id text NOT NULL,
  stripe_schedule_id text,
  status text NOT NULL,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at timestamptz,
  canceled_at timestamptz,
  default_payment_method_brand text,
  latest_invoice_id text,
  CONSTRAINT subscriptions_status_check CHECK (status IN (
    'scheduled','trialing','active','past_due','canceled','unpaid','incomplete','incomplete_expired','paused'
  ))
);

CREATE INDEX idx_subscriptions_lesson_agreement_id ON public.subscriptions(lesson_agreement_id);
CREATE INDEX idx_subscriptions_status ON public.subscriptions(status);

CREATE UNIQUE INDEX idx_subscriptions_stripe_subscription_id_unique
  ON public.subscriptions(stripe_subscription_id)
  WHERE stripe_subscription_id IS NOT NULL;

CREATE UNIQUE INDEX idx_subscriptions_stripe_schedule_id_unique
  ON public.subscriptions(stripe_schedule_id)
  WHERE stripe_schedule_id IS NOT NULL;

CREATE UNIQUE INDEX idx_subscriptions_active_per_agreement
  ON public.subscriptions(lesson_agreement_id)
  WHERE status IN ('scheduled','trialing','active','past_due','unpaid','incomplete','paused');

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions FORCE ROW LEVEL SECURITY;

CREATE POLICY subscriptions_select ON public.subscriptions
FOR SELECT TO authenticated
USING (
  is_privileged() OR EXISTS (
    SELECT 1 FROM lesson_agreements la
    WHERE la.id = subscriptions.lesson_agreement_id
      AND la.student_user_id = current_user_id()
  )
);

SELECT public.apply_audit_trail('public.subscriptions'::regclass);

GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
REVOKE ALL ON TABLE public.subscriptions FROM anon;

-- ============================================================
-- subscription_invoices: mirror of Stripe invoices
-- ============================================================
CREATE TABLE public.subscription_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  stripe_invoice_id text NOT NULL UNIQUE,
  amount_due integer NOT NULL,
  amount_paid integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'eur',
  status text NOT NULL,
  hosted_invoice_url text,
  invoice_pdf text,
  period_start timestamptz,
  period_end timestamptz,
  paid_at timestamptz
);

CREATE INDEX idx_subscription_invoices_subscription_id ON public.subscription_invoices(subscription_id);
CREATE INDEX idx_subscription_invoices_status ON public.subscription_invoices(status);

ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_invoices FORCE ROW LEVEL SECURITY;

CREATE POLICY subscription_invoices_select ON public.subscription_invoices
FOR SELECT TO authenticated
USING (
  is_privileged() OR EXISTS (
    SELECT 1 FROM subscriptions s
    JOIN lesson_agreements la ON la.id = s.lesson_agreement_id
    WHERE s.id = subscription_invoices.subscription_id
      AND la.student_user_id = current_user_id()
  )
);

SELECT public.apply_audit_trail('public.subscription_invoices'::regclass);

GRANT SELECT ON public.subscription_invoices TO authenticated;
GRANT ALL ON public.subscription_invoices TO service_role;
REVOKE ALL ON TABLE public.subscription_invoices FROM anon;

-- =============================================================================
-- Mandates list: lifecycle bucket + paginated RPC + tab counts
-- (After stripe_checkout_invitations + subscriptions + lesson_agreements.stripe_schedule_id)
-- =============================================================================

-- Mirrors src/lib/subscriptions/awaitingMandateHelpers.ts resolveMandateLifecycleStatus.
CREATE OR REPLACE FUNCTION private.mandate_lifecycle_bucket(
	p_is_active boolean,
	p_end_date date,
	p_stripe_schedule_id text,
	p_today date,
	p_has_mandate_record boolean,
	p_has_collectable boolean
)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
	SELECT CASE
		WHEN p_is_active
			AND (p_end_date IS NULL OR p_end_date >= p_today)
			AND p_stripe_schedule_id IS NULL
			AND NOT p_has_mandate_record
			AND NOT p_has_collectable
		THEN 'pending'
		WHEN NOT p_has_mandate_record THEN NULL
		WHEN p_has_collectable THEN 'active'
		WHEN p_stripe_schedule_id IS NOT NULL
			AND p_is_active
			AND (p_end_date IS NULL OR p_end_date >= p_today)
		THEN 'active'
		WHEN NOT (
			p_is_active
			AND (p_end_date IS NULL OR p_end_date >= p_today)
		) THEN NULL
		ELSE 'canceled'
	END;
$$;

REVOKE ALL ON FUNCTION private.mandate_lifecycle_bucket(boolean, date, text, date, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.mandate_lifecycle_bucket(boolean, date, text, date, boolean, boolean) FROM anon, authenticated;
ALTER FUNCTION private.mandate_lifecycle_bucket(boolean, date, text, date, boolean, boolean) OWNER TO postgres;

CREATE OR REPLACE FUNCTION public.get_mandates_paginated(
	p_limit int DEFAULT 20,
	p_offset int DEFAULT 0,
	p_search text DEFAULT NULL,
	p_tab text DEFAULT 'pending',
	p_sort_column text DEFAULT NULL,
	p_sort_direction text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
	v_result json;
	v_search_pattern text;
	v_sort_direction text;
	v_order_by text;
	v_query text;
	v_today date;
	v_tab text;
	v_sort_key text;
BEGIN
	IF NOT public.is_privileged() THEN
		RETURN private.pagination_envelope('[]'::json, 0, p_limit, p_offset);
	END IF;

	v_today := (now() AT TIME ZONE 'Europe/Amsterdam')::date;
	v_tab := lower(COALESCE(NULLIF(btrim(p_tab), ''), 'pending'));
	IF v_tab NOT IN ('pending', 'unsent', 'active', 'canceled') THEN
		v_tab := 'pending';
	END IF;

	v_search_pattern := private.pagination_search_pattern(p_search);

	v_sort_direction := private.pagination_sort_direction(
		COALESCE(NULLIF(btrim(p_sort_direction), ''), 'DESC'),
		'DESC'
	);

	v_sort_key := CASE p_sort_column
		WHEN 'student' THEN 'student_display_name'
		WHEN 'lesson_type_name' THEN 'lesson_type_name'
		WHEN 'start_date' THEN 'start_date'
		WHEN 'end_date' THEN 'end_date'
		WHEN 'last_sent_at' THEN 'last_sent_at'
		WHEN 'days_waiting' THEN 'days_waiting'
		WHEN 'agreement_active' THEN 'agreement_active'
		WHEN 'subscription_status' THEN 'subscription_status'
		ELSE NULL
	END;

	IF v_sort_key IS NULL THEN
		IF v_tab = 'pending' THEN
			v_order_by := 'mb.days_waiting DESC, mb.start_date ASC, mb.lesson_agreement_id ASC';
		ELSIF v_tab = 'unsent' THEN
			v_order_by := 'mb.start_date DESC, mb.lesson_agreement_id ASC';
		ELSE
			v_order_by := 'mb.agreement_active DESC, mb.start_date DESC, mb.lesson_agreement_id ASC';
		END IF;
	ELSIF v_tab IN ('pending', 'unsent') THEN
		v_order_by := format(
			'mb.%I %s NULLS LAST, mb.days_waiting DESC, mb.start_date ASC, mb.lesson_agreement_id ASC',
			v_sort_key,
			v_sort_direction
		);
	ELSE
		v_order_by := format(
			'mb.%I %s NULLS LAST, mb.agreement_active DESC, mb.start_date DESC, mb.lesson_agreement_id ASC',
			v_sort_key,
			v_sort_direction
		);
	END IF;

	v_query := format($q$
		WITH mandate_base AS (
			SELECT
				la.id AS lesson_agreement_id,
				la.student_user_id,
				sp.first_name,
				sp.last_name,
				sp.email AS student_email,
				sp.avatar_url,
				sp.display_name AS student_display_name,
				stu.parent_email,
				lt.name AS lesson_type_name,
				la.start_date,
				la.end_date,
				la.created_at,
				la.is_active AS agreement_active,
				inv.sent_at AS last_sent_at,
				inv.recipient_email AS invite_recipient_email,
				COALESCE(
					NULLIF(btrim(inv.recipient_email), ''),
					NULLIF(btrim(stu.parent_email), ''),
					NULLIF(btrim(sp.email), '')
				) AS recipient_email,
				GREATEST(
					0,
					$2 - COALESCE(
						(inv.sent_at AT TIME ZONE 'Europe/Amsterdam')::date,
						(la.created_at AT TIME ZONE 'Europe/Amsterdam')::date
					)
				) AS days_waiting,
				COALESCE(
					(
						SELECT s.status
						FROM public.subscriptions s
						WHERE s.lesson_agreement_id = la.id
							AND s.status IN (
								'scheduled', 'trialing', 'active', 'past_due',
								'unpaid', 'incomplete', 'paused'
							)
							AND (s.stripe_schedule_id IS NOT NULL OR s.stripe_subscription_id IS NOT NULL)
						ORDER BY s.id
						LIMIT 1
					),
					(
						SELECT s.status
						FROM public.subscriptions s
						WHERE s.lesson_agreement_id = la.id
							AND (s.stripe_schedule_id IS NOT NULL OR s.stripe_subscription_id IS NOT NULL)
						ORDER BY s.id
						LIMIT 1
					)
				) AS subscription_status,
				private.mandate_lifecycle_bucket(
					la.is_active,
					la.end_date,
					la.stripe_schedule_id,
					$2,
					(
						la.stripe_schedule_id IS NOT NULL
						OR EXISTS (
							SELECT 1
							FROM public.subscriptions s
							WHERE s.lesson_agreement_id = la.id
								AND (s.stripe_schedule_id IS NOT NULL OR s.stripe_subscription_id IS NOT NULL)
						)
					),
					EXISTS (
						SELECT 1
						FROM public.subscriptions s
						WHERE s.lesson_agreement_id = la.id
							AND s.status IN (
								'scheduled', 'trialing', 'active', 'past_due',
								'unpaid', 'incomplete', 'paused'
							)
							AND (s.stripe_schedule_id IS NOT NULL OR s.stripe_subscription_id IS NOT NULL)
					)
				) AS lifecycle_bucket
			FROM public.lesson_agreements la
			INNER JOIN public.scheduled_classes sc ON sc.id = la.scheduled_class_id
			INNER JOIN public.lesson_forms lf ON lf.id = sc.lesson_form_id
			INNER JOIN public.view_profiles_with_display_name sp ON sp.user_id = la.student_user_id
			INNER JOIN public.lesson_types lt ON lt.id = la.lesson_type_id
			LEFT JOIN public.students stu ON stu.user_id = la.student_user_id
			LEFT JOIN LATERAL (
				SELECT i.sent_at, i.recipient_email
				FROM public.stripe_checkout_invitations i
				WHERE i.lesson_agreement_id = la.id
				ORDER BY i.sent_at DESC
				LIMIT 1
			) inv ON true
			WHERE lf.payment_mode = 'subscription'
		),
		filtered AS (
			SELECT mb.*
			FROM mandate_base mb
			WHERE (
				($3 = 'pending' AND mb.lifecycle_bucket = 'pending' AND mb.last_sent_at IS NOT NULL)
				OR ($3 = 'unsent' AND mb.lifecycle_bucket = 'pending' AND mb.last_sent_at IS NULL)
				OR ($3 = 'active' AND mb.lifecycle_bucket = 'active')
				OR ($3 = 'canceled' AND mb.lifecycle_bucket = 'canceled')
			)
			AND (
				$1 IS NULL
				OR lower(mb.student_display_name) LIKE $1
				OR lower(COALESCE(mb.student_email, '')) LIKE $1
				OR lower(mb.lesson_type_name) LIKE $1
				OR lower(COALESCE(mb.recipient_email, '')) LIKE $1
			)
		),
		filtered_total AS (
			SELECT COUNT(*)::bigint AS total_count FROM filtered
		),
		paginated AS (
			SELECT mb.*, (SELECT total_count FROM filtered_total) AS total_count
			FROM filtered mb
			ORDER BY %s
			LIMIT $4
			OFFSET $5
		)
		SELECT private.pagination_envelope(
			COALESCE(
				(
					SELECT JSON_AGG(row_json ORDER BY ord)
					FROM (
						SELECT
							JSON_BUILD_OBJECT(
								'lesson_agreement_id', p.lesson_agreement_id,
								'student_user_id', p.student_user_id,
								'student', JSON_BUILD_OBJECT(
									'user_id', p.student_user_id,
									'first_name', p.first_name,
									'last_name', p.last_name,
									'email', p.student_email,
									'avatar_url', p.avatar_url
								),
								'parent_email', p.parent_email,
								'lesson_type_name', p.lesson_type_name,
								'start_date', p.start_date,
								'end_date', p.end_date,
								'created_at', p.created_at,
								'last_sent_at', p.last_sent_at,
								'recipient_email', p.recipient_email,
								'days_waiting', p.days_waiting,
								'agreement_active', p.agreement_active,
								'subscription_status', p.subscription_status,
								'lifecycle_status', CASE
									WHEN p.lifecycle_bucket IN ('active', 'canceled') THEN p.lifecycle_bucket
									ELSE NULL
								END
							) AS row_json,
							p.ord
						FROM (
							SELECT p0.*, row_number() OVER () AS ord
							FROM paginated p0
						) p
					) ordered_rows
				),
				'[]'::json
			),
			COALESCE((SELECT total_count FROM filtered_total), 0),
			$4,
			$5
		)
	$q$, v_order_by);

	EXECUTE v_query
	INTO v_result
	USING v_search_pattern, v_today, v_tab, p_limit, p_offset;

	RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_mandates_paginated(integer, integer, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_mandates_paginated(integer, integer, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_mandates_paginated(integer, integer, text, text, text, text) TO authenticated;
ALTER FUNCTION public.get_mandates_paginated(integer, integer, text, text, text, text) OWNER TO postgres;

COMMENT ON FUNCTION public.get_mandates_paginated IS
	'Paginated mandates list by tab (pending/unsent/active/canceled). SECURITY DEFINER; privileged-only. Verified by tests/rls/pagination/get_mandates_paginated.test.ts.';

CREATE OR REPLACE FUNCTION public.get_mandates_tab_counts()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
	v_today date;
BEGIN
	IF NOT public.is_privileged() THEN
		RETURN json_build_object(
			'active', 0,
			'canceled', 0,
			'pending', 0,
			'unsent', 0
		);
	END IF;

	v_today := (now() AT TIME ZONE 'Europe/Amsterdam')::date;

	RETURN (
		WITH mandate_base AS (
			SELECT
				private.mandate_lifecycle_bucket(
					la.is_active,
					la.end_date,
					la.stripe_schedule_id,
					v_today,
					(
						la.stripe_schedule_id IS NOT NULL
						OR EXISTS (
							SELECT 1
							FROM public.subscriptions s
							WHERE s.lesson_agreement_id = la.id
								AND (s.stripe_schedule_id IS NOT NULL OR s.stripe_subscription_id IS NOT NULL)
						)
					),
					EXISTS (
						SELECT 1
						FROM public.subscriptions s
						WHERE s.lesson_agreement_id = la.id
							AND s.status IN (
								'scheduled', 'trialing', 'active', 'past_due',
								'unpaid', 'incomplete', 'paused'
							)
							AND (s.stripe_schedule_id IS NOT NULL OR s.stripe_subscription_id IS NOT NULL)
					)
				) AS lifecycle_bucket,
				inv.sent_at AS last_sent_at
			FROM public.lesson_agreements la
			INNER JOIN public.scheduled_classes sc ON sc.id = la.scheduled_class_id
			INNER JOIN public.lesson_forms lf ON lf.id = sc.lesson_form_id
			LEFT JOIN LATERAL (
				SELECT i.sent_at
				FROM public.stripe_checkout_invitations i
				WHERE i.lesson_agreement_id = la.id
				ORDER BY i.sent_at DESC
				LIMIT 1
			) inv ON true
			WHERE lf.payment_mode = 'subscription'
		)
		SELECT json_build_object(
			'active', COUNT(*) FILTER (WHERE lifecycle_bucket = 'active'),
			'canceled', COUNT(*) FILTER (WHERE lifecycle_bucket = 'canceled'),
			'pending', COUNT(*) FILTER (WHERE lifecycle_bucket = 'pending' AND last_sent_at IS NOT NULL),
			'unsent', COUNT(*) FILTER (WHERE lifecycle_bucket = 'pending' AND last_sent_at IS NULL)
		)
		FROM mandate_base
	);
END;
$$;

REVOKE ALL ON FUNCTION public.get_mandates_tab_counts() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_mandates_tab_counts() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_mandates_tab_counts() TO authenticated;
ALTER FUNCTION public.get_mandates_tab_counts() OWNER TO postgres;

COMMENT ON FUNCTION public.get_mandates_tab_counts IS
	'Mandate tab badge counts. SECURITY DEFINER; privileged-only (zeros otherwise).';

-- One-off payments live per agreement, separate from subscription / mandate tables.
CREATE TABLE public.agreement_one_off_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES public.lesson_agreements(id) ON DELETE CASCADE,
  amount_cents integer NOT NULL CHECK (amount_cents >= 0),
  status text NOT NULL,
  provider_id text,
  CONSTRAINT agreement_one_off_payments_status_check CHECK (status IN (
    'pending', 'paid', 'failed', 'canceled'
  ))
);

CREATE INDEX idx_agreement_one_off_payments_agreement_id
  ON public.agreement_one_off_payments(agreement_id);

ALTER TABLE public.agreement_one_off_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agreement_one_off_payments FORCE ROW LEVEL SECURITY;

CREATE POLICY agreement_one_off_payments_select
ON public.agreement_one_off_payments FOR SELECT TO authenticated
USING (
  is_privileged() OR EXISTS (
    SELECT 1 FROM lesson_agreements la
    WHERE la.id = agreement_one_off_payments.agreement_id
      AND la.student_user_id = current_user_id()
  )
);

SELECT public.apply_audit_trail('public.agreement_one_off_payments'::regclass);

GRANT SELECT ON public.agreement_one_off_payments TO authenticated;
GRANT ALL ON public.agreement_one_off_payments TO service_role;
REVOKE ALL ON TABLE public.agreement_one_off_payments FROM anon;
