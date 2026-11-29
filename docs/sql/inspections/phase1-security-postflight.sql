-- SELECT-ONLY PROPOSAL. Expected AFTER baseline + 004 + new Phase 1 006.
-- Not a live RLS/negative authorization test. Save every result set.
BEGIN READ ONLY;
SELECT now() AS observed_at,current_database(),current_user,session_user,
       current_setting('server_version') AS server_version,
       current_setting('transaction_read_only') AS read_only;

SELECT c.relname,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity,
       c.relforcerowsecurity,c.relacl::text AS acl
FROM pg_class c WHERE c.relnamespace='public'::regnamespace
  AND c.relkind IN ('r','p') ORDER BY c.relname;
-- Require exactly 14 postgres-owned RLS ordinary tables; compare full names.

SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
FROM pg_policies WHERE schemaname IN ('public','storage')
ORDER BY schemaname,tablename,policyname;
-- 51 public policies (original 48 + 3 restrictive caps), 8 Storage policies.
-- Compare exact original definitions, not just counts. The quote holds must
-- apply to anon/authenticated ALL with false USING and WITH CHECK.

SELECT r AS role,c.relname,
       has_table_privilege(r,c.oid,'TRUNCATE') AS effective_truncate
FROM pg_class c CROSS JOIN unnest(ARRAY['anon','authenticated']) r
WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
ORDER BY c.relname,r;
-- Exactly 28 rows, all false. No destructive test.

SELECT pg_get_userbyid(d.defaclrole) AS creator,
       CASE WHEN d.defaclnamespace=0 THEN '(global)'
            ELSE d.defaclnamespace::regnamespace::text END AS schema_name,
       d.defaclobjtype,pg_get_userbyid(g.grantor) AS grantor,
       CASE WHEN g.grantee=0 THEN 'PUBLIC'
            ELSE pg_get_userbyid(g.grantee) END AS grantee,
       g.privilege_type,g.is_grantable
FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) g
ORDER BY creator,schema_name,d.defaclobjtype,grantee,g.privilege_type;
-- Compare to captured C0a: postgres/public table defaults remain 18 expanded
-- grants and no anon/authenticated TRUNCATE; other default entries unchanged.

SELECT tgname,tgenabled,pg_get_triggerdef(oid) AS definition
FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND NOT tgisinternal;
-- Require exactly the reviewed enabled provisioning trigger and its function.
SELECT n.nspname,p.proname,pg_get_userbyid(p.proowner) AS owner,
       p.prosecdef,p.proconfig,pg_get_functiondef(p.oid) AS definition,p.proacl::text
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE (n.nspname='public' AND p.proname IN
  ('handle_new_user','prevent_profile_role_change','create_wedding_with_plan',
   'save_task_with_dependencies','step119_vendor_catalog','step119_vendor_busy_dates'))
ORDER BY p.proname;
-- Compare exact baseline definitions, fixed search paths and grants.
SELECT (SELECT count(*) FROM auth.users) AS auth_users,
       (SELECT count(*) FROM storage.buckets) AS storage_buckets,
       (SELECT count(*) FROM storage.objects) AS storage_objects;
-- Before separately approved fixtures/bucket: 0/0/0.
COMMIT;
