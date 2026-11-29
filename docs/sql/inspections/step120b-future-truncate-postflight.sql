-- LOCAL SELECT-ONLY PROPOSAL; not executed. Separate approval and staging binding.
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
SELECT c.rolname AS future_table_creator,r AS application_role,
 EXISTS(SELECT 1 FROM sources s WHERE s.creator=c.rolname AND s.privilege_type='TRUNCATE'
  AND CASE WHEN s.grantee=0 THEN true ELSE pg_has_role(r::name,s.grantee,'USAGE') END)
 AS effective_future_public_table_truncate
FROM creators c CROSS JOIN unnest(ARRAY['anon','authenticated']) r ORDER BY 1,2;
-- Required after 005: postgres rows false; supabase_admin rows are residual risk,
-- not authorization to change managed creator defaults. New DDL must use postgres
-- and explicitly revoke/grant privileges inside its transaction.
SELECT pg_get_userbyid(defaclrole) AS creator,
 CASE WHEN defaclnamespace=0 THEN '(global)' ELSE defaclnamespace::regnamespace::text END AS schema,
 defaclobjtype,defaclacl::text AS acl FROM pg_default_acl ORDER BY creator,schema,defaclobjtype;
SELECT r AS application_role,c.relname,has_table_privilege(r,c.oid,'TRUNCATE') AS effective_truncate,
 c.relacl::text AS acl
FROM pg_class c CROSS JOIN unnest(ARRAY['anon','authenticated']) r
WHERE c.relnamespace='public'::regnamespace AND c.relkind='r' ORDER BY 1,2;
COMMIT;
