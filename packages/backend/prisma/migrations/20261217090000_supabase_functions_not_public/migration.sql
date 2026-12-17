-- Supabase hardening, third pass: functions created by later migrations are not callable by everyone.
--
-- PostgreSQL grants EXECUTE on every new function to PUBLIC, and every role (anon and authenticated included) is a
-- member of PUBLIC. 20261011090000 removed the anon/authenticated default privileges on functions in "public", but that
-- does not touch the PUBLIC grant, so a function added later would be callable signed out over Supabase's RPC endpoint
-- unless its migration remembered to revoke it. Reported in issue #57.
--
-- The PUBLIC default can only be removed globally: per-schema default privileges are added to the global ones and
-- cannot take a global grant away. It applies to functions created by the role that runs the migrations, which is the
-- role that owns the application's functions. That role keeps EXECUTE as the owner; anyone else needs an explicit GRANT.
-- Safe on plain PostgreSQL.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

-- Functions already in "public" that this role owns and that no extension installed: take PUBLIC's EXECUTE away too.
-- Extension functions are left alone, since column defaults and other roles may depend on them.
DO $$ DECLARE f record; BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)
      AND p.prokind IN ('f', 'p')
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', f.sig);
  END LOOP;
END $$;
