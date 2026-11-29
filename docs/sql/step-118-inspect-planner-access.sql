-- Step 118: READ-ONLY metadata export. Run in Supabase SQL Editor.
-- This SELECT returns one JSON cell; export/copy its complete value.
-- No application rows, auth users, credentials, or tokens are selected.
-- Do not execute the CREATE statements contained in the returned definitions.
WITH target_tables AS (
  SELECT c.oid, n.nspname AS schema_name, c.relname AS table_name,
         c.relrowsecurity, c.relforcerowsecurity, c.relowner, c.relacl
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind IN ('r', 'p')
    AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_toast%'
    AND c.relname IN (
      'profiles', 'weddings', 'wedding_members', 'milestones',
      'tasks', 'task_dependencies'
    )
), application_functions AS (
  -- Include public helpers, functions in the discovered application schemas,
  -- and policy/trigger helpers referenced directly by the target relations.
  -- PL/pgSQL body calls may not have catalog dependencies: inspect returned
  -- source for further helper names and export them separately if necessary.
  SELECT p.*, n.nspname AS schema_name
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE p.prokind IN ('f', 'p')
    AND n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND (
      n.nspname = 'public'
      OR n.nspname IN (SELECT schema_name FROM target_tables)
      OR p.oid IN (
        SELECT d.refobjid
        FROM pg_catalog.pg_depend d
        JOIN pg_catalog.pg_policy pol ON pol.oid = d.objid
        WHERE d.classid = 'pg_catalog.pg_policy'::regclass
          AND d.refclassid = 'pg_catalog.pg_proc'::regclass
          AND pol.polrelid IN (SELECT oid FROM target_tables)
      )
      OR p.oid IN (
        SELECT tgfoid FROM pg_catalog.pg_trigger
        WHERE tgrelid IN (SELECT oid FROM target_tables)
      )
      OR p.proname IN ('create_wedding_with_plan', 'save_task_with_dependencies')
    )
    AND NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_depend d
      WHERE d.classid = 'pg_catalog.pg_proc'::regclass
        AND d.objid = p.oid AND d.deptype = 'e'
    )
)
SELECT jsonb_pretty(jsonb_build_object(
  'server_version', current_setting('server_version'),
  'tables', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'schema', t.schema_name, 'table', t.table_name,
      'owner', pg_catalog.pg_get_userbyid(t.relowner),
      'rls_enabled', t.relrowsecurity, 'rls_forced', t.relforcerowsecurity,
      'acl', t.relacl,
      'effective_api_privileges', (
        SELECT jsonb_agg(jsonb_build_object(
          'role', r.rolname,
          'select', has_table_privilege(r.oid, t.oid, 'SELECT'),
          'insert', has_table_privilege(r.oid, t.oid, 'INSERT'),
          'update', has_table_privilege(r.oid, t.oid, 'UPDATE'),
          'delete', has_table_privilege(r.oid, t.oid, 'DELETE')
        ) ORDER BY r.rolname)
        FROM pg_catalog.pg_roles r
        WHERE r.rolname IN ('anon', 'authenticated')
      ),
      'columns', (
        SELECT jsonb_agg(jsonb_build_object(
          'name', a.attname,
          'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
          'not_null', a.attnotnull,
          'default', pg_catalog.pg_get_expr(ad.adbin, ad.adrelid),
          'identity', a.attidentity, 'generated', a.attgenerated,
          'acl', a.attacl
        ) ORDER BY a.attnum)
        FROM pg_catalog.pg_attribute a
        LEFT JOIN pg_catalog.pg_attrdef ad
          ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
        WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
      )
    ) ORDER BY t.schema_name, t.table_name)
    FROM target_tables t
  ), '[]'::jsonb),
  'constraints_including_inbound_foreign_keys', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'table', con.conrelid::regclass::text, 'name', con.conname,
      'type', con.contype,
      'definition', pg_catalog.pg_get_constraintdef(con.oid),
      'validated', con.convalidated
    ) ORDER BY con.conrelid::regclass::text, con.conname)
    FROM pg_catalog.pg_constraint con
    WHERE con.conrelid IN (SELECT oid FROM target_tables)
       OR con.confrelid IN (SELECT oid FROM target_tables)
  ), '[]'::jsonb),
  'indexes', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'table', i.indrelid::regclass::text,
      'definition', pg_catalog.pg_get_indexdef(i.indexrelid)
    ) ORDER BY i.indexrelid)
    FROM pg_catalog.pg_index i
    WHERE i.indrelid IN (SELECT oid FROM target_tables)
  ), '[]'::jsonb),
  'policies', COALESCE((
    SELECT jsonb_agg(to_jsonb(pol) ORDER BY pol.schemaname, pol.tablename, pol.policyname)
    FROM pg_catalog.pg_policies pol
    WHERE EXISTS (
      SELECT 1 FROM target_tables t
      WHERE t.schema_name = pol.schemaname AND t.table_name = pol.tablename
    )
  ), '[]'::jsonb),
  'triggers', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'table', tr.tgrelid::regclass::text, 'name', tr.tgname,
      'enabled', tr.tgenabled, 'internal', tr.tgisinternal,
      'definition', pg_catalog.pg_get_triggerdef(tr.oid)
    ) ORDER BY tr.tgrelid::regclass::text, tr.tgname)
    FROM pg_catalog.pg_trigger tr
    WHERE tr.tgrelid IN (SELECT oid FROM target_tables)
  ), '[]'::jsonb),
  'functions', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'schema', f.schema_name, 'name', f.proname,
      'identity_arguments', pg_catalog.pg_get_function_identity_arguments(f.oid),
      'security_definer', f.prosecdef,
      'owner', pg_catalog.pg_get_userbyid(f.proowner),
      'configuration', f.proconfig, 'acl', f.proacl,
      'effective_api_execute', (
        SELECT jsonb_agg(jsonb_build_object(
          'role', r.rolname,
          'execute', has_function_privilege(r.oid, f.oid, 'EXECUTE')
        ) ORDER BY r.rolname)
        FROM pg_catalog.pg_roles r
        WHERE r.rolname IN ('anon', 'authenticated')
      ),
      'definition', pg_catalog.pg_get_functiondef(f.oid)
    ) ORDER BY f.schema_name, f.proname, f.oid)
    FROM application_functions f
  ), '[]'::jsonb),
  'enum_values', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'type', typ.typname,
      'value', e.enumlabel, 'sort_order', e.enumsortorder
    ) ORDER BY n.nspname, typ.typname, e.enumsortorder)
    FROM pg_catalog.pg_type typ
    JOIN pg_catalog.pg_namespace n ON n.oid = typ.typnamespace
    JOIN pg_catalog.pg_enum e ON e.enumtypid = typ.oid
    WHERE n.nspname = 'public'
       OR n.nspname IN (SELECT schema_name FROM target_tables)
  ), '[]'::jsonb),
  'schema_privileges', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'owner', pg_catalog.pg_get_userbyid(n.nspowner),
      'acl', n.nspacl
    ) ORDER BY n.nspname)
    FROM pg_catalog.pg_namespace n
    WHERE n.nspname = 'public'
       OR n.nspname IN (SELECT schema_name FROM target_tables)
  ), '[]'::jsonb),
  'api_roles', COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'role', r.rolname, 'superuser', r.rolsuper,
      'bypass_rls', r.rolbypassrls, 'inherits', r.rolinherit
    ) ORDER BY r.rolname)
    FROM pg_catalog.pg_roles r
    WHERE r.rolname IN ('anon', 'authenticated', 'service_role')
  ), '[]'::jsonb)
)) AS step_118_schema_export;
