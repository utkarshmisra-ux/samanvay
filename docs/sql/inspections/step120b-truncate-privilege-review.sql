-- READ-ONLY DIAGNOSTICS FOR REVIEW. NOT EXECUTED.
-- Run only after SELECT execution is approved. Export results privately before
-- applying hardening. They include no application/customer row contents.
-- Query 1: exact direct grants, grantor, PUBLIC and grant options.
SELECT c.relname AS table_name,
 CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(g.grantee) END AS grantee,
 pg_catalog.pg_get_userbyid(g.grantor) AS grantor,g.is_grantable
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))) g
WHERE n.nspname='public' AND c.relname IN
 ('chat_messages','milestones','profiles','quote_payments','quotes','task_dependencies','tasks','wedding_members','wedding_vendor_payments','wedding_vendors','weddings')
 AND g.privilege_type='TRUNCATE'
ORDER BY c.relname,grantee,grantor;

-- Query 2: effective rights for every database role, including inherited/implicit
-- owner/superuser rights. Does not execute TRUNCATE or SET ROLE.
SELECT c.relname AS table_name,r.rolname,r.rolcanlogin,r.rolsuper,r.rolbypassrls,
 pg_catalog.has_table_privilege(r.oid,c.oid,'TRUNCATE') AS effective_truncate,
 pg_catalog.has_table_privilege(r.oid,c.oid,'SELECT') AS effective_select,
 pg_catalog.has_table_privilege(r.oid,c.oid,'INSERT') AS effective_insert,
 pg_catalog.has_table_privilege(r.oid,c.oid,'UPDATE') AS effective_update,
 pg_catalog.has_table_privilege(r.oid,c.oid,'DELETE') AS effective_delete
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN pg_catalog.pg_roles r
WHERE n.nspname='public' AND c.relname IN
 ('chat_messages','milestones','profiles','quote_payments','quotes','task_dependencies','tasks','wedding_members','wedding_vendor_payments','wedding_vendors','weddings')
ORDER BY c.relname,r.rolname;

-- Query 3: PG17 per-edge options. rolinherit alone is insufficient to decide
-- whether authenticator/maintenance sessions inherit or can SET another role.
SELECT pg_catalog.pg_get_userbyid(m.roleid) AS granted_role,
 pg_catalog.pg_get_userbyid(m.member) AS member,
 pg_catalog.pg_get_userbyid(m.grantor) AS grantor,
 m.admin_option,m.inherit_option,m.set_option
FROM pg_catalog.pg_auth_members m ORDER BY granted_role,member,grantor;

-- Query 4: future-table recurrence/default grant sources. No defaults changed.
SELECT pg_catalog.pg_get_userbyid(d.defaclrole) AS creator,
 CASE WHEN d.defaclnamespace=0 THEN '(global)' ELSE n.nspname END AS schema_name,
 CASE WHEN g.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(g.grantee) END AS grantee,
 pg_catalog.pg_get_userbyid(g.grantor) AS grantor,g.is_grantable
FROM pg_catalog.pg_default_acl d LEFT JOIN pg_catalog.pg_namespace n ON n.oid=d.defaclnamespace
CROSS JOIN LATERAL pg_catalog.aclexplode(d.defaclacl) g
WHERE d.defaclobjtype='r' AND (d.defaclnamespace=0 OR n.nspname='public') AND g.privilege_type='TRUNCATE'
ORDER BY creator,schema_name,grantee;
