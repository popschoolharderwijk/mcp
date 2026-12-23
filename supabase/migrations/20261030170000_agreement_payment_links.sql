-- Fixed payment link per agreement (token hash only) + rate-limit log for "send new link".
-- Also: commitment compute/enforce + privileged cancel RPC (needs app_settings).
CREATE TABLE public.agreement_payment_links (
	lesson_agreement_id uuid PRIMARY KEY REFERENCES public.lesson_agreements(id) ON DELETE CASCADE,
	token_hash text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	rotated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agreement_payment_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agreement_payment_links FORCE ROW LEVEL SECURITY;

CREATE POLICY agreement_payment_links_service_only ON public.agreement_payment_links
	AS PERMISSIVE FOR ALL TO service_role
	USING (true)
	WITH CHECK (true);

GRANT ALL ON public.agreement_payment_links TO service_role;
REVOKE ALL ON public.agreement_payment_links FROM anon, authenticated;

CREATE TABLE public.payment_link_requests (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	lesson_agreement_id uuid NOT NULL REFERENCES public.lesson_agreements(id) ON DELETE CASCADE,
	created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_link_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_link_requests FORCE ROW LEVEL SECURITY;

CREATE POLICY payment_link_requests_service_only ON public.payment_link_requests
	AS PERMISSIVE FOR ALL TO service_role
	USING (true)
	WITH CHECK (true);

CREATE INDEX payment_link_requests_agreement_created_idx
	ON public.payment_link_requests (lesson_agreement_id, created_at DESC);

GRANT ALL ON public.payment_link_requests TO service_role;
REVOKE ALL ON public.payment_link_requests FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Commitment compute helpers (private: not PostgREST-exposed)
-- ---------------------------------------------------------------------------

-- Last day of the calendar month that contains (start + N months − 1 day).
CREATE OR REPLACE FUNCTION private.compute_commitment_end(p_start_date date, p_months integer)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
	SELECT (
		date_trunc(
			'month',
			p_start_date + make_interval(months => GREATEST(p_months, 1)) - interval '1 day'
		)
		+ interval '1 month'
		- interval '1 day'
	)::date
$$;

COMMENT ON FUNCTION private.compute_commitment_end(date, integer) IS
	'Commitment floor: last day of month containing (start + months − 1 day).';

REVOKE ALL ON FUNCTION private.compute_commitment_end(date, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.compute_commitment_end(date, integer) FROM anon, authenticated;
ALTER FUNCTION private.compute_commitment_end(date, integer) OWNER TO postgres;

-- Inclusive end date of the school year that contains p_as_of.
CREATE OR REPLACE FUNCTION private.compute_school_year_end(
	p_as_of date,
	p_start_month integer,
	p_end_month integer
)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
	as_of_ord integer := EXTRACT(MONTH FROM p_as_of)::integer * 100 + EXTRACT(DAY FROM p_as_of)::integer;
	start_ord integer := p_start_month * 100 + 1;
	end_day integer := EXTRACT(
		DAY FROM (
			date_trunc('month', make_date(2024, p_end_month, 1)) + interval '1 month' - interval '1 day'
		)
	)::integer;
	end_ord integer := p_end_month * 100 + end_day;
	cal_year integer := EXTRACT(YEAR FROM p_as_of)::integer;
	start_year integer;
	end_year integer;
BEGIN
	IF p_start_month <= p_end_month THEN
		IF as_of_ord >= start_ord AND as_of_ord <= end_ord THEN
			start_year := cal_year;
		ELSIF as_of_ord > end_ord THEN
			start_year := cal_year;
		ELSE
			start_year := cal_year - 1;
		END IF;
		end_year := start_year;
	ELSIF as_of_ord >= start_ord THEN
		start_year := cal_year;
		end_year := start_year + 1;
	ELSIF as_of_ord <= end_ord THEN
		start_year := cal_year - 1;
		end_year := start_year + 1;
	ELSE
		start_year := cal_year;
		end_year := start_year + 1;
	END IF;

	RETURN (
		date_trunc('month', make_date(end_year, p_end_month, 1))
		+ interval '1 month'
		- interval '1 day'
	)::date;
END;
$$;

REVOKE ALL ON FUNCTION private.compute_school_year_end(date, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.compute_school_year_end(date, integer, integer) FROM anon, authenticated;
ALTER FUNCTION private.compute_school_year_end(date, integer, integer) OWNER TO postgres;

CREATE OR REPLACE FUNCTION private.compute_cancellation_effective_date(
	p_today date,
	p_commitment_end date,
	p_notice_days integer,
	p_school_year_start_month integer,
	p_school_year_end_month integer,
	p_existing_end_date date DEFAULT NULL
)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
	notice_date date := p_today + GREATEST(p_notice_days, 0);
	computed date;
	school_end date;
BEGIN
	IF p_commitment_end IS NULL THEN
		RAISE EXCEPTION 'commitment_end is required' USING ERRCODE = '22023';
	END IF;

	IF notice_date <= p_commitment_end THEN
		computed := p_commitment_end;
	ELSE
		school_end := private.compute_school_year_end(
			p_today,
			p_school_year_start_month,
			p_school_year_end_month
		);
		IF notice_date <= school_end THEN
			computed := school_end;
		ELSE
			computed := private.compute_school_year_end(
				(school_end + 1)::date,
				p_school_year_start_month,
				p_school_year_end_month
			);
		END IF;
	END IF;

	IF p_existing_end_date IS NOT NULL
		AND p_existing_end_date < computed
		AND p_existing_end_date >= p_commitment_end
	THEN
		RETURN p_existing_end_date;
	END IF;

	RETURN computed;
END;
$$;

REVOKE ALL ON FUNCTION private.compute_cancellation_effective_date(date, date, integer, integer, integer, date)
	FROM PUBLIC;
REVOKE ALL ON FUNCTION private.compute_cancellation_effective_date(date, date, integer, integer, integer, date)
	FROM anon, authenticated;
ALTER FUNCTION private.compute_cancellation_effective_date(date, date, integer, integer, integer, date)
	OWNER TO postgres;

-- ---------------------------------------------------------------------------
-- Enforce trigger (reads app_settings.agreements.min_commitment_months)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.lesson_agreements_enforce_commitment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
	months integer := 6;
	settings_value jsonb;
BEGIN
	SELECT value INTO settings_value
	FROM public.app_settings
	WHERE key = 'agreements';

	IF settings_value ? 'min_commitment_months' THEN
		months := GREATEST(1, LEAST(24, COALESCE((settings_value->>'min_commitment_months')::integer, 6)));
	END IF;

	-- Commitment applies only to subscription + recurring lesson forms.
	IF EXISTS (
		SELECT 1
		FROM public.scheduled_classes sc
		JOIN public.lesson_forms lf ON lf.id = sc.lesson_form_id
		WHERE sc.id = NEW.scheduled_class_id
		  AND (lf.payment_mode <> 'subscription' OR lf.event_mode <> 'recurring')
	) THEN
		NEW.commitment_end := NULL;
		RETURN NEW;
	END IF;

	IF TG_OP = 'INSERT' OR NEW.start_date IS DISTINCT FROM OLD.start_date THEN
		NEW.commitment_end := private.compute_commitment_end(NEW.start_date, months);
	END IF;

	IF NEW.end_date IS NOT NULL
		AND NEW.commitment_end IS NOT NULL
		AND NEW.end_date < NEW.commitment_end
	THEN
		RAISE EXCEPTION 'end_date must be on or after commitment_end (%)', NEW.commitment_end
			USING ERRCODE = '23514';
	END IF;

	RETURN NEW;
END;
$$;

ALTER FUNCTION public.lesson_agreements_enforce_commitment() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.lesson_agreements_enforce_commitment() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lesson_agreements_enforce_commitment() FROM anon;
REVOKE EXECUTE ON FUNCTION public.lesson_agreements_enforce_commitment() FROM authenticated;

DROP TRIGGER IF EXISTS lesson_agreements_enforce_commitment ON public.lesson_agreements;
CREATE TRIGGER lesson_agreements_enforce_commitment
	BEFORE INSERT OR UPDATE ON public.lesson_agreements
	FOR EACH ROW
	EXECUTE FUNCTION public.lesson_agreements_enforce_commitment();

-- ---------------------------------------------------------------------------
-- Privileged cancel RPC
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cancel_lesson_agreement(p_agreement_id uuid)
RETURNS TABLE (
	end_date date,
	cancellation_effective_date date,
	cancellation_requested_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
DECLARE
	agreements_value jsonb;
	school_year_value jsonb;
	notice_days integer := 30;
	start_month integer := 9;
	end_month integer := 7;
	row public.lesson_agreements%ROWTYPE;
	effective date;
	requested_at timestamptz := now();
BEGIN
	IF public.current_user_id() IS NULL THEN
		RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
	END IF;

	SELECT * INTO row
	FROM public.lesson_agreements
	WHERE id = p_agreement_id
	FOR UPDATE;

	-- Non-owners (and missing ids) get the same privilege error so existence is not leaked.
	IF NOT public.is_privileged()
		AND (NOT FOUND OR row.student_user_id IS DISTINCT FROM public.current_user_id())
	THEN
		RAISE EXCEPTION 'insufficient_privileges' USING ERRCODE = '42501';
	END IF;

	IF NOT FOUND THEN
		RAISE EXCEPTION 'agreement not found' USING ERRCODE = 'P0002';
	END IF;

	IF row.cancellation_requested_at IS NOT NULL THEN
		RAISE EXCEPTION 'agreement already cancelled' USING ERRCODE = 'P0001';
	END IF;

	IF NOT row.is_active THEN
		RAISE EXCEPTION 'agreement is not active' USING ERRCODE = 'P0001';
	END IF;

	IF row.commitment_end IS NULL THEN
		RAISE EXCEPTION 'commitment_end missing' USING ERRCODE = 'P0001';
	END IF;

	SELECT value INTO agreements_value FROM public.app_settings WHERE key = 'agreements';
	SELECT value INTO school_year_value FROM public.app_settings WHERE key = 'school_year';

	IF agreements_value ? 'cancellation_notice_days' THEN
		notice_days := GREATEST(
			0,
			LEAST(365, COALESCE((agreements_value->>'cancellation_notice_days')::integer, 30))
		);
	END IF;

	IF school_year_value ? 'start_month' THEN
		start_month := COALESCE((school_year_value->>'start_month')::integer, 9);
	END IF;
	IF school_year_value ? 'end_month' THEN
		end_month := COALESCE((school_year_value->>'end_month')::integer, 7);
	END IF;

	effective := private.compute_cancellation_effective_date(
		CURRENT_DATE,
		row.commitment_end,
		notice_days,
		start_month,
		end_month,
		row.end_date
	);

	UPDATE public.lesson_agreements la
	SET
		cancellation_requested_at = requested_at,
		cancellation_effective_date = effective,
		end_date = effective
	WHERE la.id = p_agreement_id;

	RETURN QUERY
	SELECT effective, effective, requested_at;
END;
$$;

ALTER FUNCTION public.cancel_lesson_agreement(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.cancel_lesson_agreement(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_lesson_agreement(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_lesson_agreement(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_lesson_agreement(uuid) TO service_role;
