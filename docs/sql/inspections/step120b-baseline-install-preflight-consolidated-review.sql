-- REVIEW COPY ONLY: consolidated Block C for nsazrpclkscyzicgmrif.
-- Independently verify staging project and postgres role in SQL Editor first.
-- Original eight SELECT expressions preserved; only result presentation changes.
-- One statement snapshot; no DDL/DML, role changes or settings changes.
BEGIN READ ONLY;
WITH
session_checks AS (
SELECT current_user AS deployment_role,
 current_setting('server_version') AS server_version,
 current_setting('transaction_read_only') AS inspection_read_only,
 current_user='postgres' AS required_postgres,
 current_setting('check_function_bodies')='on' AS required_function_body_checks,
 current_setting('server_version_num')::int BETWEEN 170000 AND 179999 AS required_pg17,
 (SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user) AS required_bypassrls,
 has_database_privilege(current_user,current_database(),'CREATE') AS required_schema_creation,
 has_schema_privilege(current_user,'public','CREATE') AS required_public_creation
),
object_checks AS (
SELECT to_regclass('auth.users') IS NOT NULL AS required_auth_users,
 to_regclass('storage.objects') IS NOT NULL AS required_storage_objects,
 to_regclass('storage.buckets') IS NOT NULL AS required_storage_buckets,
 to_regprocedure('auth.uid()') IS NOT NULL AS required_auth_uid,
 to_regprocedure('pg_catalog.gen_random_uuid()') IS NOT NULL AS required_uuid_generator,
 to_regnamespace('step119_vendor_security') IS NULL AS required_no_helper_schema,
 to_regnamespace('step120_private') IS NULL AS required_no_commerce_schema,
 EXISTS(SELECT 1 FROM pg_language WHERE lanname='plpgsql') AS required_plpgsql,
 EXISTS(SELECT 1 FROM pg_language WHERE lanname='sql') AS required_sql_language
),
empty_checks AS (
SELECT NOT EXISTS (
 SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')
 AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid='pg_class'::regclass AND d.objid=c.oid AND d.deptype='e')
) AS required_empty_app_relations,
NOT EXISTS (
 SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public'
 AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')
) AS required_empty_app_functions,
NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname IN ('public','storage')) AS required_no_existing_policies,
NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND NOT tgisinternal) AS required_no_custom_signup_triggers,
NOT EXISTS(SELECT 1 FROM auth.users) AS required_no_auth_accounts,
NOT EXISTS(SELECT 1 FROM storage.buckets) AS required_no_buckets,
NOT EXISTS(SELECT 1 FROM storage.objects) AS required_no_storage_objects
),
managed_checks AS (
SELECT has_schema_privilege(current_user,'auth','USAGE') AS required_auth_usage,
 has_schema_privilege(current_user,'storage','USAGE') AS required_storage_usage,
 has_table_privilege(current_user,'auth.users','REFERENCES') AS required_auth_fk_right,
 has_table_privilege(current_user,'auth.users','TRIGGER') AS required_signup_trigger_right,
 pg_has_role(current_user,(SELECT relowner FROM pg_class WHERE oid='storage.objects'::regclass),'USAGE') AS observed_native_storage_owner_authority,
 ((SELECT rolsuper FROM pg_roles WHERE rolname=current_user)
  OR pg_has_role(current_user,(SELECT relowner FROM pg_class WHERE oid='storage.objects'::regclass),'USAGE')
  OR coalesce((nullif(current_setting('supautils.policy_grants',true),'')::jsonb -> current_user) ? 'storage.objects',false)
 ) AS required_storage_policy_authority_declared,
 (SELECT relrowsecurity FROM pg_class WHERE oid='storage.objects'::regclass) AS required_storage_objects_rls,
 (SELECT relrowsecurity FROM pg_class WHERE oid='storage.buckets'::regclass) AS required_storage_buckets_rls,
 (SELECT prorettype='uuid'::regtype FROM pg_proc WHERE oid='auth.uid()'::regprocedure) AS required_auth_uid_uuid,
 (SELECT prorettype='uuid'::regtype FROM pg_proc WHERE oid='pg_catalog.gen_random_uuid()'::regprocedure) AS required_generator_uuid
),
role_checks AS (
SELECT r AS app_role,
 NOT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb) AS required_ordinary_role,
 NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=r::regrole::oid) AS required_no_parent_memberships,
 has_schema_privilege(r,'public','USAGE') AS required_public_usage,
 NOT has_schema_privilege(r,'public','CREATE') AS required_no_public_create,
 has_schema_privilege(r,'auth','USAGE') AS required_auth_usage,
 has_function_privilege(r,'auth.uid()','EXECUTE') AS required_auth_uid_execute,
 has_function_privilege(r,'pg_catalog.gen_random_uuid()','EXECUTE') AS required_generator_execute
FROM unnest(ARRAY['anon','authenticated']) r JOIN pg_roles ON rolname=r
),
storage_checks AS (
SELECT privilege,
 has_table_privilege('authenticated','storage.objects',privilege) AS required_authenticated_storage_right
FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE']) privilege
),
column_checks AS (
SELECT required.object_name, required.column_name, required.type_name,
 EXISTS(SELECT 1 FROM pg_attribute a WHERE a.attrelid=to_regclass(required.object_name)
 AND a.attname=required.column_name AND NOT a.attisdropped
 AND format_type(a.atttypid,a.atttypmod)=required.type_name) AS required_column
FROM (VALUES ('auth.users','id','uuid'),('auth.users','raw_user_meta_data','jsonb'),
 ('storage.objects','bucket_id','text'),('storage.objects','name','text'),
 ('storage.buckets','id','text'),('storage.buckets','public','boolean'),
 ('storage.buckets','file_size_limit','bigint'),('storage.buckets','allowed_mime_types','text[]')
) required(object_name,column_name,type_name)
),
key_checks AS (
SELECT EXISTS (
 SELECT 1 FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attname='id'
 WHERE c.conrelid='auth.users'::regclass AND c.contype IN ('p','u')
 AND c.convalidated AND c.conkey=ARRAY[a.attnum]::smallint[]
) AS required_auth_id_unique
),
result_rows AS (
 SELECT 1 AS section_order, 'session'::text AS section,
  'deployment'::text AS scope, to_jsonb(s) AS observed
 FROM session_checks s
 UNION ALL
 SELECT 2, 'objects', 'managed dependencies', to_jsonb(s) FROM object_checks s
 UNION ALL
 SELECT 3, 'emptiness', 'blank staging', to_jsonb(s) FROM empty_checks s
 UNION ALL
 SELECT 4, 'managed permissions', 'deployment', to_jsonb(s) FROM managed_checks s
 UNION ALL
 SELECT 5, 'application roles', s.app_role, to_jsonb(s) FROM role_checks s
 UNION ALL
 SELECT 6, 'Storage privileges', s.privilege, to_jsonb(s) FROM storage_checks s
 UNION ALL
 SELECT 7, 'required columns', s.object_name || '.' || s.column_name, to_jsonb(s)
 FROM column_checks s
 UNION ALL
 SELECT 8, 'Auth key', 'auth.users.id', to_jsonb(s) FROM key_checks s
)
SELECT r.section, r.scope, e.key AS check_name,
 e.value AS observed_value,
 left(e.key,9)='required_' AS required_check,
 CASE WHEN left(e.key,9)='required_'
  THEN (e.value #>> '{}')::boolean
 END AS passed
FROM result_rows r
CROSS JOIN LATERAL jsonb_each(r.observed) e
ORDER BY r.section_order, r.scope, e.key;
COMMIT;
