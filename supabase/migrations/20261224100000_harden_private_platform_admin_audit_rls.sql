-- Harden the private platform-admin audit log.
--
-- The live table is owned by postgres and has no direct grants to anon,
-- authenticated, or service_role. The only application write paths inspected
-- are SECURITY DEFINER admin RPCs owned by postgres with an empty search_path
-- and fully-qualified object references. PostgreSQL table owners bypass RLS
-- unless FORCE ROW LEVEL SECURITY is enabled, so these controlled RPCs retain
-- their insert path while direct client access is denied by the absence of
-- client policies.
--
-- Do not add broad client policies or FORCE ROW LEVEL SECURITY here.
-- Apply only after the migration-history reconciliation and staging tests.

ALTER TABLE private.platform_admin_audit
  ENABLE ROW LEVEL SECURITY;
