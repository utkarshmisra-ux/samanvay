-- Executed observational evidence for nsazrpclkscyzicgmrif only.
-- No mutations; no app/Auth/Storage routines invoked. Exact executed SELECT text.
-- Inspector identity request preceded these three transactions and is in result JSON.

BEGIN READ ONLY;
SELECT jsonb_build_object(
'q1',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT now() AS observed_at,current_database(),current_user,session_user,
 current_setting('server_version') AS server_version,
 current_setting('transaction_read_only') AS transaction_read_only,
 current_setting('default_transaction_read_only') AS default_transaction_read_only,
 current_setting('check_function_bodies') AS check_function_bodies,
 (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS inspector_bypassrls) t),
'q2',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT nspname,pg_get_userbyid(nspowner) AS owner,nspacl::text AS acl
FROM pg_namespace
WHERE nspname NOT LIKE 'pg_%' AND nspname <> 'information_schema'
ORDER BY nspname) t),
'q3',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,
 c.relrowsecurity,c.relforcerowsecurity,c.relacl::text AS acl,
 c.reltuples AS estimated_rows_not_exact
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('public','step119_vendor_security','step120_private')
 AND c.relkind IN ('r','p','v','m','S','f')
ORDER BY n.nspname,c.relname) t),
'q4',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT (SELECT count(*) FROM auth.users) AS auth_user_count,
 (SELECT count(*) FROM storage.buckets) AS storage_bucket_count,
 (SELECT count(*) FROM storage.objects) AS storage_object_count) t),
'q5',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT id,name,public,file_size_limit,allowed_mime_types FROM storage.buckets ORDER BY id) t),
'q6',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS arguments,
 pg_get_function_result(p.oid) AS result,pg_get_userbyid(p.proowner) AS owner,
 p.prosecdef,p.proconfig,p.proacl::text AS acl
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE (n.nspname IN ('public','step119_vendor_security','step120_private')
 AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e'))
 OR p.oid IN (to_regprocedure('auth.uid()'),to_regprocedure('pg_catalog.gen_random_uuid()'))
ORDER BY n.nspname,p.proname,arguments) t),
'q7',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
FROM pg_policies WHERE schemaname IN ('public','storage') ORDER BY schemaname,tablename,policyname) t),
'q8',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT tgname,tgenabled,pg_get_triggerdef(oid) AS definition
FROM pg_trigger WHERE tgrelid=to_regclass('auth.users') AND NOT tgisinternal ORDER BY tgname) t),
'q9',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT required.object_name,required.column_name,required.type_name,
 format_type(a.atttypid,a.atttypmod) AS observed_type,a.attnotnull,
 format_type(a.atttypid,a.atttypmod)=required.type_name AS type_matches
FROM (VALUES ('auth.users','id','uuid'),('auth.users','raw_user_meta_data','jsonb'),
 ('storage.objects','bucket_id','text'),('storage.objects','name','text'),
 ('storage.buckets','id','text'),('storage.buckets','public','boolean'),
 ('storage.buckets','file_size_limit','bigint'),('storage.buckets','allowed_mime_types','text[]')
) required(object_name,column_name,type_name)
LEFT JOIN pg_attribute a ON a.attrelid=to_regclass(required.object_name)
 AND a.attname=required.column_name AND NOT a.attisdropped) t),
'q10',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT conname,contype,convalidated,pg_get_constraintdef(oid) AS definition
FROM pg_constraint WHERE conrelid=to_regclass('auth.users') AND contype IN ('p','u') ORDER BY conname) t),
'q11',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT extname,extversion,extnamespace::regnamespace AS schema FROM pg_extension ORDER BY extname) t),
'q12',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT lanname FROM pg_language WHERE lanname IN ('sql','plpgsql') ORDER BY lanname) t),
'q13',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT rolname,rolsuper,rolbypassrls,rolcreaterole,rolcreatedb,rolinherit
FROM pg_roles WHERE rolname IN ('postgres','anon','authenticated','service_role','authenticator',current_user) ORDER BY rolname) t),
'q14',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT pg_get_userbyid(member) AS member,pg_get_userbyid(roleid) AS parent,
 admin_option,inherit_option,set_option FROM pg_auth_members ORDER BY member,parent) t),
'q15',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT r AS inspected_role,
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
FROM unnest(ARRAY['postgres','anon','authenticated']) r) t),
'q16',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT pg_get_userbyid(relowner) AS owner,relname,relrowsecurity,relacl::text AS acl
FROM pg_class WHERE oid IN (to_regclass('auth.users'),to_regclass('storage.objects'),to_regclass('storage.buckets'))) t),
'q17',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT r AS inspected_role,privilege,has_table_privilege(r,'storage.objects',privilege) AS effective
FROM unnest(ARRAY['postgres','authenticated']) r CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) privilege) t),
'q18',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT pg_get_userbyid(defaclrole) AS creator,
 CASE WHEN defaclnamespace=0 THEN '(global)' ELSE defaclnamespace::regnamespace::text END AS schema,
 defaclobjtype,defaclacl::text AS acl FROM pg_default_acl
WHERE defaclnamespace=0 OR defaclnamespace=to_regnamespace('public') ORDER BY creator,schema,defaclobjtype) t),
'q19',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT current_setting('pgrst.db_schemas',true) AS pgrst_schema_hint_not_gateway_proof) t));
COMMIT;

BEGIN READ ONLY; SELECT jsonb_build_object('supplemental',(SELECT jsonb_build_object(
 'observed_at',now(),
 'executing_user',current_user,
 'session_user',session_user,
 'transaction_read_only',current_setting('transaction_read_only'),
 'shared_preload_libraries',current_setting('shared_preload_libraries',true),
 'session_preload_libraries',current_setting('session_preload_libraries',true),
 'supautils_policy_grants',current_setting('supautils.policy_grants',true),
 'postgres_catalog_rights',(SELECT row_to_json(t) FROM (SELECT
 has_database_privilege('postgres',current_database(),'CREATE') AS database_create,
 has_schema_privilege('postgres','public','CREATE') AS public_create,
 has_schema_privilege('postgres','auth','USAGE') AS auth_usage,
 has_schema_privilege('postgres','storage','USAGE') AS storage_usage,
 has_table_privilege('postgres','auth.users','SELECT') AS auth_select,
 has_table_privilege('postgres','auth.users','REFERENCES') AS auth_references,
 has_table_privilege('postgres','auth.users','TRIGGER') AS auth_trigger,
 has_language_privilege('postgres','sql','USAGE') AS sql_usage,
 has_language_privilege('postgres','plpgsql','USAGE') AS plpgsql_usage,
 has_function_privilege('postgres','auth.uid()','EXECUTE') AS auth_uid_execute,
 has_function_privilege('postgres','pg_catalog.gen_random_uuid()','EXECUTE') AS uuid_execute,
 pg_has_role('postgres',(SELECT relowner FROM pg_class WHERE oid='storage.objects'::regclass),'USAGE') AS storage_native_owner_authority,
 pg_has_role('postgres',(SELECT relowner FROM pg_class WHERE oid='storage.objects'::regclass),'SET') AS storage_can_set_owner,
 pg_has_role('postgres',(SELECT relowner FROM pg_class WHERE oid='auth.users'::regclass),'USAGE') AS auth_native_owner_authority) t),
 'auth_id_validated_single_key',EXISTS(SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attname='id' WHERE c.conrelid='auth.users'::regclass AND c.contype IN ('p','u') AND c.convalidated AND c.conkey=ARRAY[a.attnum]::smallint[]),
 'helper_schema_absent',to_regnamespace('step119_vendor_security') IS NULL,
 'commerce_schema_absent',to_regnamespace('step120_private') IS NULL,
 'app_role_schema_create',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',r,'schema',n.nspname)),'[]'::jsonb) FROM unnest(ARRAY['anon','authenticated']) r CROSS JOIN pg_namespace n WHERE has_schema_privilege(r,n.oid,'CREATE')),
 'postgres_public_default_expanded',(SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.grantee,g.privilege_type),'[]'::jsonb) FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) g WHERE d.defaclrole='postgres'::regrole::oid AND d.defaclnamespace='public'::regnamespace::oid AND d.defaclobjtype='r')
)),'default_check_1',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (WITH creators AS (
 SELECT oid,rolname FROM pg_roles WHERE rolname IN ('postgres','supabase_admin')
), sources AS (
 SELECT c.rolname AS creator,g.* FROM creators c
 LEFT JOIN pg_default_acl d ON d.defaclrole=c.oid AND d.defaclnamespace=0 AND d.defaclobjtype='r'
 CROSS JOIN LATERAL aclexplode(coalesce(d.defaclacl,acldefault('r',c.oid))) g
 UNION ALL
 SELECT c.rolname AS creator,g.* FROM creators c
 JOIN pg_default_acl d ON d.defaclrole=c.oid AND d.defaclnamespace='public'::regnamespace::oid AND d.defaclobjtype='r'
 CROSS JOIN LATERAL aclexplode(d.defaclacl) g
)
SELECT c.rolname AS future_table_creator,r AS application_role,
 EXISTS(SELECT 1 FROM sources s WHERE s.creator=c.rolname AND s.privilege_type='TRUNCATE'
  AND CASE WHEN s.grantee=0 THEN true ELSE pg_has_role(r::name,s.grantee,'USAGE') END)
 AS effective_future_public_table_truncate
FROM creators c CROSS JOIN unnest(ARRAY['anon','authenticated']) r ORDER BY 1,2) t),'default_check_2',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT pg_get_userbyid(defaclrole) AS creator,
 CASE WHEN defaclnamespace=0 THEN '(global)' ELSE defaclnamespace::regnamespace::text END AS schema,
 defaclobjtype,defaclacl::text AS acl FROM pg_default_acl ORDER BY creator,schema,defaclobjtype) t),'default_check_3',(SELECT coalesce(jsonb_agg(row_to_json(t)),'[]'::jsonb) FROM (SELECT r AS application_role,c.relname,has_table_privilege(r,c.oid,'TRUNCATE') AS effective_truncate,
 c.relacl::text AS acl
FROM pg_class c CROSS JOIN unnest(ARRAY['anon','authenticated']) r
WHERE c.relnamespace='public'::regnamespace AND c.relkind='r' ORDER BY 1,2) t)); COMMIT;

BEGIN READ ONLY;
SELECT jsonb_build_object(
 'observed_at',now(),
 'reviewed_005_acl_matches',(
 SELECT count(*)=20 AND coalesce(bool_and(
  g.grantor='postgres'::regrole::oid AND NOT g.is_grantable AND
  ((g.grantee='postgres'::regrole::oid AND g.privilege_type=ANY(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']))
   OR (g.grantee IN ('anon'::regrole::oid,'authenticated'::regrole::oid,'service_role'::regrole::oid) AND g.privilege_type=ANY(ARRAY['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'])))),false)
 FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) g
 WHERE d.defaclrole='postgres'::regrole::oid AND d.defaclnamespace='public'::regnamespace::oid AND d.defaclobjtype='r'),
 'no_applicable_global_truncate',NOT EXISTS(
 SELECT 1 FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) g CROSS JOIN unnest(ARRAY['anon','authenticated']) r
 WHERE d.defaclrole='postgres'::regrole::oid AND d.defaclnamespace=0 AND d.defaclobjtype='r'
 AND g.privilege_type='TRUNCATE' AND CASE WHEN g.grantee=0 THEN true ELSE pg_has_role(r::name,g.grantee,'USAGE') END),
 'ordinary_app_roles',(
 SELECT count(*)=2 AND bool_and(NOT(rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb))
 FROM pg_roles WHERE rolname IN ('anon','authenticated')),
 'no_app_parent_memberships',NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member IN ('anon'::regrole::oid,'authenticated'::regrole::oid)),
 'no_app_database_create',NOT EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated']) r WHERE has_database_privilege(r,current_database(),'CREATE')),
 'auth_uid_uuid',(SELECT prorettype='uuid'::regtype FROM pg_proc WHERE oid='auth.uid()'::regprocedure),
 'core_uuid_uuid',(SELECT prorettype='uuid'::regtype FROM pg_proc WHERE oid='pg_catalog.gen_random_uuid()'::regprocedure)
) AS guard_review;
COMMIT;
