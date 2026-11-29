-- Step 120B: current staging preflight, read-only only.
-- Intended project nsazrpclkscyzicgmrif. Verify get_project_url first.
-- Does not impersonate postgres; deployment rights are inspected by role name.
-- Do not interpret inspector restrictions as deployment-role failures.
BEGIN READ ONLY;
SELECT now() AS observed_at,current_database(),current_user,session_user,
 current_setting('server_version') AS server_version,
 current_setting('transaction_read_only') AS transaction_read_only,
 current_setting('default_transaction_read_only') AS default_transaction_read_only,
 current_setting('check_function_bodies') AS check_function_bodies,
 (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS inspector_bypassrls;

SELECT nspname,pg_get_userbyid(nspowner) AS owner,nspacl::text AS acl
FROM pg_namespace
WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema'
ORDER BY nspname;

SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,
 c.relrowsecurity,c.relforcerowsecurity,c.relacl::text AS acl,
 c.reltuples AS estimated_rows_not_exact
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('public','step119_vendor_security','step120_private')
 AND c.relkind IN ('r','p','v','m','S','f')
ORDER BY n.nspname,c.relname;

SELECT (SELECT count(*) FROM auth.users) AS auth_user_count,
 (SELECT count(*) FROM storage.buckets) AS storage_bucket_count,
 (SELECT count(*) FROM storage.objects) AS storage_object_count;
SELECT id,name,public,file_size_limit,allowed_mime_types FROM storage.buckets ORDER BY id;

SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS arguments,
 pg_get_function_result(p.oid) AS result,pg_get_userbyid(p.proowner) AS owner,
 p.prosecdef,p.proconfig,p.proacl::text AS acl
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE (n.nspname IN ('public','step119_vendor_security','step120_private')
 AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e'))
 OR p.oid IN (to_regprocedure('auth.uid()'),to_regprocedure('pg_catalog.gen_random_uuid()'))
ORDER BY n.nspname,p.proname,arguments;

SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
FROM pg_policies WHERE schemaname IN ('public','storage') ORDER BY schemaname,tablename,policyname;
SELECT tgname,tgenabled,pg_get_triggerdef(oid) AS definition
FROM pg_trigger WHERE tgrelid=to_regclass('auth.users') AND NOT tgisinternal ORDER BY tgname;

SELECT required.object_name,required.column_name,required.type_name,
 format_type(a.atttypid,a.atttypmod) AS observed_type,a.attnotnull,
 format_type(a.atttypid,a.atttypmod)=required.type_name AS type_matches
FROM (VALUES ('auth.users','id','uuid'),('auth.users','raw_user_meta_data','jsonb'),
 ('storage.objects','bucket_id','text'),('storage.objects','name','text'),
 ('storage.buckets','id','text'),('storage.buckets','public','boolean'),
 ('storage.buckets','file_size_limit','bigint'),('storage.buckets','allowed_mime_types','text[]')
) required(object_name,column_name,type_name)
LEFT JOIN pg_attribute a ON a.attrelid=to_regclass(required.object_name)
 AND a.attname=required.column_name AND NOT a.attisdropped;
SELECT conname,contype,convalidated,pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE conrelid=to_regclass('auth.users') AND contype IN ('p','u') ORDER BY conname;

SELECT extname,extversion,extnamespace::regnamespace AS schema FROM pg_extension ORDER BY extname;
SELECT lanname FROM pg_language WHERE lanname IN ('sql','plpgsql') ORDER BY lanname;
SELECT rolname,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,rolinherit
FROM pg_roles WHERE rolname IN ('postgres','anon','authenticated','service_role','authenticator',current_user) ORDER BY rolname;
SELECT pg_get_userbyid(member) AS member,pg_get_userbyid(roleid) AS parent,
 admin_option,inherit_option,set_option FROM pg_auth_members ORDER BY member,parent;

SELECT r AS inspected_role,
 has_database_privilege(r,current_database(),'CREATE') AS database_create,
 has_schema_privilege(r,'public','USAGE') AS public_usage,
 has_schema_privilege(r,'public','CREATE') AS public_create,
 has_schema_privilege(r,'auth','USAGE') AS auth_usage,
 has_schema_privilege(r,'storage','USAGE') AS storage_usage,
 has_table_privilege(r,'auth.users','REFERENCES') AS auth_references,
 has_table_privilege(r,'auth.users','TRIGGER') AS auth_trigger,
 has_function_privilege(r,to_regprocedure('auth.uid()'),'EXECUTE') AS auth_uid_execute,
 has_function_privilege(r,to_regprocedure('pg_catalog.gen_random_uuid()'),'EXECUTE') AS uuid_execute,
 pg_has_role(r,(SELECT relowner FROM pg_class WHERE oid=to_regclass('storage.objects')),'USAGE') AS inherits_storage_owner
FROM unnest(ARRAY['postgres','anon','authenticated']) r;
SELECT pg_get_userbyid(relowner) AS owner,relname,relrowsecurity,relacl::text AS acl
FROM pg_class WHERE oid IN (to_regclass('auth.users'),to_regclass('storage.objects'),to_regclass('storage.buckets'));
SELECT r AS inspected_role,privilege,has_table_privilege(r,'storage.objects',privilege) AS effective
FROM unnest(ARRAY['postgres','authenticated']) r CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) privilege;
SELECT pg_get_userbyid(defaclrole) AS creator,
 CASE WHEN defaclnamespace=0 THEN '(global)' ELSE defaclnamespace::regnamespace::text END AS schema,
 defaclobjtype,defaclacl::text AS acl FROM pg_default_acl
WHERE defaclnamespace=0 OR defaclnamespace=to_regnamespace('public') ORDER BY creator,schema,defaclobjtype;
SELECT current_setting('pgrst.db_schemas',true) AS pgrst_schema_hint_not_gateway_proof;
COMMIT;
