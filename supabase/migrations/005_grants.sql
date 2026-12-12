-- ============================================================
-- API ROLE GRANTS
-- ============================================================
-- Supabase exposes the public schema through the anon, authenticated and
-- service_role roles. Tables created by migrations do not always inherit the
-- default privileges (for example when the migration is applied under a role
-- other than postgres), which makes every query fail with:
--
--   permission denied for table <name>  (SQLSTATE 42501)
--
-- Grants only control which verbs a role may attempt; row visibility is still
-- enforced by the RLS policies in 002_rls_policies.sql.

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables in schema public to anon, authenticated, service_role;
grant all privileges on all sequences in schema public to anon, authenticated, service_role;
grant all privileges on all routines in schema public to anon, authenticated, service_role;

-- Keep future tables/functions created in this schema accessible too.
alter default privileges in schema public
  grant all privileges on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant all privileges on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant all privileges on routines to anon, authenticated, service_role;
