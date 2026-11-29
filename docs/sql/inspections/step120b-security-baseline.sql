-- READ-ONLY REVIEW QUERY. NOT EXECUTED. No customer rows, passwords or JWTs.
-- Keep output private: definitions/settings can contain sensitive operational information.
-- Independently review against Step 119 and the staging plan BEFORE approving its digest.
-- MD5 is a drift checksum, not authentication or a cryptographic approval signature.
WITH objects AS (
 SELECT c.oid,n.nspname,c.relname,c.relowner,c.relacl,c.relrowsecurity,c.relforcerowsecurity,c.relkind
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('public','step119_vendor_security') OR (n.nspname='storage' AND c.relname IN ('objects','buckets'))
), snapshot AS (
 SELECT jsonb_build_object(
 'functions',coalesce((SELECT jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'owner',pg_catalog.pg_get_userbyid(p.proowner),'acl',p.proacl::text,'definition',pg_catalog.pg_get_functiondef(p.oid),
 'anon_execute',pg_catalog.has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated_execute',pg_catalog.has_function_privilege('authenticated',p.oid,'EXECUTE')) ORDER BY n.nspname,p.proname,p.oid::regprocedure::text)
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE p.prokind IN ('f','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname !~ '^pg_'),'[]'::jsonb),
 'policies',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.schemaname,p.tablename,p.policyname) FROM pg_catalog.pg_policies p
 WHERE p.schemaname IN ('public','step119_vendor_security') OR (p.schemaname='storage' AND p.tablename='objects')),'[]'::jsonb),
 'relations',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',o.nspname,'name',o.relname,'owner',pg_catalog.pg_get_userbyid(o.relowner),'acl',o.relacl::text,'rls',o.relrowsecurity,'force_rls',o.relforcerowsecurity) ORDER BY o.nspname,o.relname) FROM objects o),'[]'::jsonb),
 'effective_table_grants',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',o.nspname,'name',o.relname,'role',r.name,'privilege',p.name,'allowed',pg_catalog.has_table_privilege(r.name,o.oid,p.name)) ORDER BY o.nspname,o.relname,r.name,p.name)
 FROM objects o CROSS JOIN (VALUES('anon'),('authenticated')) r(name) CROSS JOIN (VALUES('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(name) WHERE o.relkind IN ('r','p','v','m','f')),'[]'::jsonb),
 'columns',coalesce((SELECT jsonb_agg(jsonb_build_object('schema',o.nspname,'table',o.relname,'column',a.attname,'type',pg_catalog.format_type(a.atttypid,a.atttypmod),'not_null',a.attnotnull,'acl',a.attacl::text,
 'anon_select',pg_catalog.has_column_privilege('anon',o.oid,a.attnum,'SELECT'),'auth_select',pg_catalog.has_column_privilege('authenticated',o.oid,a.attnum,'SELECT'),
 'anon_insert',pg_catalog.has_column_privilege('anon',o.oid,a.attnum,'INSERT'),'auth_insert',pg_catalog.has_column_privilege('authenticated',o.oid,a.attnum,'INSERT'),
 'anon_update',pg_catalog.has_column_privilege('anon',o.oid,a.attnum,'UPDATE'),'auth_update',pg_catalog.has_column_privilege('authenticated',o.oid,a.attnum,'UPDATE')) ORDER BY o.nspname,o.relname,a.attnum)
 FROM objects o JOIN pg_catalog.pg_attribute a ON a.attrelid=o.oid WHERE a.attnum>0 AND NOT a.attisdropped AND o.relkind IN ('r','p','v','m','f')),'[]'::jsonb),
 'indexes',coalesce((SELECT jsonb_agg(jsonb_build_object('table',i.indrelid::regclass::text,'index',i.indexrelid::regclass::text,'definition',pg_catalog.pg_get_indexdef(i.indexrelid),'valid',i.indisvalid,'ready',i.indisready,'unique',i.indisunique) ORDER BY i.indexrelid::regclass::text) FROM pg_catalog.pg_index i JOIN objects o ON o.oid=i.indrelid),'[]'::jsonb),
 'constraints',coalesce((SELECT jsonb_agg(jsonb_build_object('table',c.conrelid::regclass::text,'name',c.conname,'definition',pg_catalog.pg_get_constraintdef(c.oid),'validated',c.convalidated) ORDER BY c.conrelid::regclass::text,c.conname) FROM pg_catalog.pg_constraint c JOIN objects o ON o.oid=c.conrelid),'[]'::jsonb),
 'triggers',coalesce((SELECT jsonb_agg(jsonb_build_object('table',t.tgrelid::regclass::text,'name',t.tgname,'enabled',t.tgenabled,'definition',pg_catalog.pg_get_triggerdef(t.oid)) ORDER BY t.tgrelid::regclass::text,t.tgname) FROM pg_catalog.pg_trigger t JOIN objects o ON o.oid=t.tgrelid WHERE NOT t.tgisinternal),'[]'::jsonb),
 'schemas',coalesce((SELECT jsonb_agg(jsonb_build_object('name',n.nspname,'owner',pg_catalog.pg_get_userbyid(n.nspowner),'acl',n.nspacl::text,'anon_create',pg_catalog.has_schema_privilege('anon',n.oid,'CREATE'),'auth_create',pg_catalog.has_schema_privilege('authenticated',n.oid,'CREATE')) ORDER BY n.nspname) FROM pg_catalog.pg_namespace n WHERE n.nspname IN ('public','step119_vendor_security','auth','storage')),'[]'::jsonb),
 'roles',coalesce((SELECT jsonb_agg(jsonb_build_object('name',r.rolname,'super',r.rolsuper,'bypass',r.rolbypassrls,'inherit',r.rolinherit,'create_role',r.rolcreaterole,'create_db',r.rolcreatedb) ORDER BY r.rolname) FROM pg_catalog.pg_roles r WHERE r.rolname IN ('postgres','anon','authenticated','authenticator','service_role')),'[]'::jsonb),
 'memberships',coalesce((SELECT jsonb_agg(jsonb_build_object('role',m.roleid::regrole::text,'member',m.member::regrole::text,'admin',m.admin_option) ORDER BY m.roleid::regrole::text,m.member::regrole::text) FROM pg_catalog.pg_auth_members m),'[]'::jsonb),
 'default_acl',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.defaclrole,d.defaclnamespace,d.defaclobjtype) FROM pg_catalog.pg_default_acl d),'[]'::jsonb),
 'role_settings',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.setdatabase,s.setrole) FROM pg_catalog.pg_db_role_setting s WHERE s.setrole IN (0,'authenticator'::regrole::oid)),'[]'::jsonb),
 'bucket',(SELECT jsonb_build_object('id',b.id,'public',b.public,'file_size_limit',b.file_size_limit,'allowed_mime_types',b.allowed_mime_types) FROM storage.buckets b WHERE b.id='vendor-portfolios')
 ) AS evidence
)
SELECT md5(evidence::text) AS catalog_md5,evidence FROM snapshot;
