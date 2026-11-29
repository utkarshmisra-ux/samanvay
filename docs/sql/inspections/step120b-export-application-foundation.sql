-- READ-ONLY schema metadata extraction, no application/account/object rows.
-- Run only through the verified original-project read-only connection.
-- Definitions are source data for local review, NOT instructions to execute.
WITH target AS (
 SELECT c.*,n.nspname AS schema_name FROM pg_catalog.pg_class c
 JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')
 AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid='pg_catalog.pg_class'::regclass AND d.objid=c.oid AND d.deptype='e')
), funcs AS (
 SELECT p.*,n.nspname AS schema_name FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname IN ('public','step119_vendor_security') AND p.prokind IN ('f','p')
 AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid='pg_catalog.pg_proc'::regclass AND d.objid=p.oid AND d.deptype='e')
)
SELECT jsonb_build_object(
 'server_version',current_setting('server_version'),'role',current_user,'read_only',current_setting('transaction_read_only'),
 'search_path',current_setting('search_path'),
 'tables',coalesce((SELECT jsonb_agg(jsonb_build_object(
  'schema',t.schema_name,'name',t.relname,'kind',t.relkind,'owner',pg_catalog.pg_get_userbyid(t.relowner),
  'rls',t.relrowsecurity,'force_rls',t.relforcerowsecurity,'options',t.reloptions,'persistence',t.relpersistence,
  'columns',(SELECT jsonb_agg(jsonb_build_object('name',a.attname,'type',pg_catalog.format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,'default',pg_catalog.pg_get_expr(ad.adbin,ad.adrelid),'collation',CASE WHEN a.attcollation<>0 AND a.attcollation<>(SELECT typcollation FROM pg_catalog.pg_type WHERE oid=a.atttypid) THEN a.attcollation::regcollation::text END,'acl',a.attacl) ORDER BY a.attnum)
    FROM pg_catalog.pg_attribute a LEFT JOIN pg_catalog.pg_attrdef ad ON ad.adrelid=a.attrelid AND ad.adnum=a.attnum WHERE a.attrelid=t.oid AND a.attnum>0 AND NOT a.attisdropped),
  'grants',(SELECT jsonb_agg(jsonb_build_object('role',CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(g.grantee) END,'grantor',pg_catalog.pg_get_userbyid(g.grantor),'privilege',g.privilege_type,'grantable',g.is_grantable) ORDER BY g.grantee,g.privilege_type) FROM pg_catalog.aclexplode(coalesce(t.relacl,pg_catalog.acldefault('r',t.relowner))) g)
 ) ORDER BY t.relname) FROM target t),'[]'::jsonb),
 'constraints',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',t.schema_name,'table',t.relname,'name',c.conname,'type',c.contype,'definition',pg_catalog.pg_get_constraintdef(c.oid),'validated',c.convalidated,'reference',CASE WHEN c.confrelid<>0 THEN c.confrelid::regclass::text END) ORDER BY t.relname,c.conname) FROM pg_catalog.pg_constraint c JOIN target t ON t.oid=c.conrelid),'[]'::jsonb),
 'indexes',coalesce((SELECT jsonb_agg(jsonb_build_object('table',t.relname,'name',x.relname,'definition',pg_catalog.pg_get_indexdef(i.indexrelid),'valid',i.indisvalid,'ready',i.indisready,'constraint_index',EXISTS(SELECT 1 FROM pg_catalog.pg_constraint c WHERE c.conindid=i.indexrelid AND c.contype IN ('p','u','x'))) ORDER BY t.relname,x.relname) FROM pg_catalog.pg_index i JOIN target t ON t.oid=i.indrelid JOIN pg_catalog.pg_class x ON x.oid=i.indexrelid),'[]'::jsonb),
 'functions',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',p.schema_name,'name',p.proname,'kind',p.prokind,'signature',format('%I.%I(%s)',p.schema_name,p.proname,pg_catalog.pg_get_function_identity_arguments(p.oid)),'owner',pg_catalog.pg_get_userbyid(p.proowner),'definition',pg_catalog.pg_get_functiondef(p.oid),
  'grants',(SELECT jsonb_agg(jsonb_build_object('role',CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(g.grantee) END,'grantor',pg_catalog.pg_get_userbyid(g.grantor),'privilege',g.privilege_type,'grantable',g.is_grantable) ORDER BY g.grantee,g.privilege_type) FROM pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) g)
 ) ORDER BY p.schema_name,p.proname,p.oid) FROM funcs p),'[]'::jsonb),
 'triggers',coalesce((SELECT jsonb_agg(jsonb_build_object('table',t.tgrelid::regclass::text,'name',t.tgname,'enabled',t.tgenabled,'definition',pg_catalog.pg_get_triggerdef(t.oid),'function',t.tgfoid::regprocedure::text) ORDER BY t.tgrelid,t.tgname) FROM pg_catalog.pg_trigger t WHERE NOT t.tgisinternal AND (t.tgrelid IN(SELECT oid FROM target) OR (t.tgrelid='auth.users'::regclass AND t.tgname='on_auth_user_created'))),'[]'::jsonb),
 'policies',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.schemaname,p.tablename,p.policyname) FROM pg_catalog.pg_policies p WHERE p.schemaname='public' OR (p.schemaname='storage' AND p.tablename='objects' AND p.policyname LIKE 'step119_%')),'[]'::jsonb),
 'custom_types',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',n.nspname,'name',t.typname,'kind',t.typtype)) FROM pg_catalog.pg_type t JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname IN ('public','step119_vendor_security') AND t.typtype IN ('e','d') AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid='pg_catalog.pg_type'::regclass AND d.objid=t.oid AND d.deptype='e')),'[]'::jsonb),
 'inheritance',coalesce((SELECT jsonb_agg(jsonb_build_object('child',i.inhrelid::regclass::text,'parent',i.inhparent::regclass::text)) FROM pg_catalog.pg_inherits i WHERE i.inhrelid IN(SELECT oid FROM target) OR i.inhparent IN(SELECT oid FROM target)),'[]'::jsonb),
 'rules',coalesce((SELECT jsonb_agg(pg_catalog.pg_get_ruledef(r.oid)) FROM pg_catalog.pg_rewrite r WHERE r.ev_class IN(SELECT oid FROM target)),'[]'::jsonb),
 'extensions',(SELECT jsonb_agg(jsonb_build_object('name',e.extname,'version',e.extversion,'schema',n.nspname) ORDER BY e.extname) FROM pg_catalog.pg_extension e JOIN pg_catalog.pg_namespace n ON n.oid=e.extnamespace),
 'helper_schema',(SELECT jsonb_build_object('name',n.nspname,'owner',pg_catalog.pg_get_userbyid(n.nspowner),'grants',(SELECT jsonb_agg(jsonb_build_object('role',CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(g.grantee) END,'grantor',pg_catalog.pg_get_userbyid(g.grantor),'privilege',g.privilege_type,'grantable',g.is_grantable) ORDER BY g.grantee,g.privilege_type) FROM pg_catalog.aclexplode(coalesce(n.nspacl,pg_catalog.acldefault('n',n.nspowner))) g)) FROM pg_catalog.pg_namespace n WHERE n.nspname='step119_vendor_security'),
 'bucket',(SELECT jsonb_build_object('id',id,'name',name,'public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types) FROM storage.buckets WHERE id='vendor-portfolios'),
 'source_data_counts',jsonb_build_object('quotes',(SELECT count(*) FROM public.quotes),'quote_payments',(SELECT count(*) FROM public.quote_payments),'wedding_vendors',(SELECT count(*) FROM public.wedding_vendors),'wedding_vendor_payments',(SELECT count(*) FROM public.wedding_vendor_payments),'booking_calendar',(SELECT count(*) FROM public.vendor_calendar_events WHERE event_type='booking'))
) AS foundation;
