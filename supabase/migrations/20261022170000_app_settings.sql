-- Generic application settings (key → jsonb value).

CREATE TABLE public.app_settings (
	key text PRIMARY KEY,
	value jsonb NOT NULL
);

SELECT public.apply_audit_trail('public.app_settings'::regclass);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings FORCE ROW LEVEL SECURITY;

CREATE POLICY app_settings_select_all
ON public.app_settings
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY app_settings_insert_site_admin
ON public.app_settings
FOR INSERT
TO authenticated
WITH CHECK (is_site_admin());

CREATE POLICY app_settings_update_site_admin
ON public.app_settings
FOR UPDATE
TO authenticated
USING (is_site_admin())
WITH CHECK (is_site_admin());

CREATE POLICY app_settings_delete_site_admin
ON public.app_settings
FOR DELETE
TO authenticated
USING (is_site_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON TABLE public.app_settings TO service_role;
REVOKE ALL ON TABLE public.app_settings FROM anon;
