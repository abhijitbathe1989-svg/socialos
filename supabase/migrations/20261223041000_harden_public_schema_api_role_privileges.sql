-- Harden API role privileges in the public schema.
-- RLS does not apply to TRUNCATE, so remove it from both client roles.
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

-- Anonymous clients may submit consented marketplace enquiries only.
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM anon;
GRANT INSERT ON TABLE public.marketplace_enquiries TO anon;

-- Published projections are read-only API surfaces.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.published_property_listings, public.published_property_service_providers FROM anon, authenticated;
