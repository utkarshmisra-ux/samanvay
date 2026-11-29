-- PREPARED OFFLINE ONLY. Run manually on verified staging nsazrpclkscyzicgmrif.
-- Same SELECT-only capture before and after 005; export the single JSON result.
-- Requires complete count visibility (postgres BYPASSRLS as previously reviewed).
BEGIN READ ONLY;
WITH creators AS (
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
SELECT jsonb_build_object(
 'session',jsonb_build_object('observed_at',now(),'current_database',current_database(),
   'current_user',current_user,'session_user',session_user,
   'server_version',current_setting('server_version'),
   'transaction_read_only',current_setting('transaction_read_only'),
   'default_transaction_read_only',current_setting('default_transaction_read_only'),
   'stage_target_attestation',current_setting('samanvay.stage_target_ref',true),
   'inspector_bypassrls',(SELECT rolbypassrls FROM pg_roles WHERE rolname=current_user)),
 'counts',jsonb_build_object('auth_users',(SELECT count(*) FROM auth.users),
   'storage_buckets',(SELECT count(*) FROM storage.buckets),
   'storage_objects',(SELECT count(*) FROM storage.objects)),
 'defaults',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY creator,schema_name,object_type),'[]'::jsonb)
   FROM (SELECT pg_get_userbyid(d.defaclrole) AS creator,
     CASE WHEN d.defaclnamespace=0 THEN '(global)' ELSE d.defaclnamespace::regnamespace::text END AS schema_name,
     d.defaclobjtype AS object_type,d.defaclacl::text AS acl,
     (SELECT jsonb_agg(jsonb_build_object('grantee',CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(g.grantee) END,
       'grantor',pg_get_userbyid(g.grantor),'privilege',g.privilege_type,'grantable',g.is_grantable)
       ORDER BY g.grantee,g.grantor,g.privilege_type,g.is_grantable)
       FROM aclexplode(d.defaclacl) g) AS grants
     FROM pg_default_acl d) t),
 'future_truncate',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY creator,application_role),'[]'::jsonb)
   FROM (SELECT c.rolname AS creator,r AS application_role,
     EXISTS(SELECT 1 FROM sources s WHERE s.creator=c.rolname AND s.privilege_type='TRUNCATE'
       AND CASE WHEN s.grantee=0 THEN true ELSE pg_has_role(r::name,s.grantee,'USAGE') END) AS effective
     FROM creators c CROSS JOIN unnest(ARRAY['anon','authenticated']) r) t),
 'roles',(SELECT jsonb_agg(jsonb_build_object('role',rolname,'superuser',rolsuper,
   'bypassrls',rolbypassrls,'create_role',rolcreaterole,'create_db',rolcreatedb,
   'inherit',rolinherit,'login',rolcanlogin) ORDER BY rolname) FROM pg_roles),
 'memberships',(SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.roleid,m.member,m.grantor),'[]'::jsonb) FROM pg_auth_members m),
 'schemas',(SELECT jsonb_agg(jsonb_build_object('name',nspname,'owner',pg_get_userbyid(nspowner),'acl',nspacl::text)
   ORDER BY nspname) FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname<>'information_schema'),
 'relations',(SELECT coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,
   'kind',c.relkind,'owner',pg_get_userbyid(c.relowner),'acl',c.relacl::text,
   'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity) ORDER BY n.nspname,c.relname),'[]'::jsonb)
   FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
   WHERE (n.nspname IN ('public','step119_vendor_security','step120_private') AND c.relkind IN ('r','p','v','m','S','f'))
     OR c.oid IN (to_regclass('auth.users'),to_regclass('storage.buckets'),to_regclass('storage.objects'))),
 'app_functions',(SELECT coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,
   'arguments',pg_get_function_identity_arguments(p.oid),'owner',pg_get_userbyid(p.proowner),
   'acl',p.proacl::text,'security_definer',p.prosecdef,'config',p.proconfig)
   ORDER BY n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)),'[]'::jsonb)
   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname IN ('public','step119_vendor_security','step120_private')
     AND NOT EXISTS(SELECT 1 FROM pg_depend d WHERE d.classid='pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')),
 'policies',(SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname),'[]'::jsonb)
   FROM pg_policies p WHERE schemaname IN ('public','storage')),
 'custom_auth_triggers',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',tgname,'enabled',tgenabled,
   'definition',pg_get_triggerdef(oid)) ORDER BY tgname),'[]'::jsonb)
   FROM pg_trigger WHERE tgrelid=to_regclass('auth.users') AND NOT tgisinternal),
 'existing_public_table_truncate',(SELECT coalesce(jsonb_agg(jsonb_build_object('role',r,'table',c.relname,
   'effective',has_table_privilege(r,c.oid,'TRUNCATE')) ORDER BY r,c.relname),'[]'::jsonb)
   FROM pg_class c CROSS JOIN unnest(ARRAY['anon','authenticated']) r
   WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p'))
) AS checkpoint_capture;
COMMIT;
