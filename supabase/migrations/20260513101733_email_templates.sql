-- Consolidated email templates: table + initial template seeds.

-- ============================================================
-- Part 1: email_templates table
-- ============================================================
CREATE TABLE public.email_templates (
	event_key text PRIMARY KEY,
	subject text NOT NULL,
	body_markdown text NOT NULL
);

SELECT public.apply_audit_trail('public.email_templates'::regclass);

ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates FORCE ROW LEVEL SECURITY;

CREATE POLICY email_templates_select ON public.email_templates
	FOR SELECT TO authenticated USING (public.is_privileged());

CREATE POLICY email_templates_insert_site_admin ON public.email_templates
	FOR INSERT TO authenticated WITH CHECK (is_site_admin());

CREATE POLICY email_templates_update_site_admin ON public.email_templates
	FOR UPDATE TO authenticated
	USING (is_site_admin())
	WITH CHECK (is_site_admin());

CREATE POLICY email_templates_delete_site_admin ON public.email_templates
	FOR DELETE TO authenticated USING (is_site_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_templates TO authenticated;
REVOKE ALL ON TABLE public.email_templates FROM anon;

-- (Default email template rows in supabase/seeds/bootstrap.sql)
