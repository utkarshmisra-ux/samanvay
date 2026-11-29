-- STAGING-ONLY LOCAL PROPOSAL. NOT EXECUTED; not in automatic migrations.
-- Separate explicit approval, independently verified host and fresh ACL capture
-- required. Set samanvay.stage_target_ref only in that approved session.
-- Removes ONLY postgres/public future-table TRUNCATE for anon/authenticated.
-- Preserves service_role, other creators/schemas/defaults and existing objects.
-- Preferred order: approved Dashboard settings -> this proposal -> revised
-- baseline -> fidelity verification -> 004 -> hardened verification -> bucket.
-- Baseline explicitly regrants legacy table TRUNCATE; this cannot replace 004.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET LOCAL search_path=pg_catalog;
DO $correction$
DECLARE
 target_acl aclitem[];
 expected_acl jsonb;
 actual_acl jsonb;
 other_defaults jsonb;
 remaining_defaults jsonb;
 app_role text;
BEGIN
 IF current_user <> 'postgres'
  OR current_setting('samanvay.stage_target_ref',true) IS DISTINCT FROM 'nsazrpclkscyzicgmrif'
  OR current_setting('server_version_num')::int NOT BETWEEN 170000 AND 179999 THEN
  RAISE EXCEPTION 'Verified staging postgres PG17 session required';
 END IF;
 -- Session attestation is NOT database/project identification.
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname IN ('anon','authenticated')
  AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb))
  OR EXISTS(SELECT 1 FROM pg_auth_members WHERE member IN ('anon'::regrole::oid,'authenticated'::regrole::oid)) THEN
  RAISE EXCEPTION 'Unexpected application privilege/membership drift';
 END IF;
 SELECT defaclacl INTO target_acl FROM pg_default_acl
 WHERE defaclrole='postgres'::regrole::oid AND defaclnamespace='public'::regnamespace::oid AND defaclobjtype='r';
 IF target_acl IS NULL THEN RAISE EXCEPTION 'Expected public table default entry missing; inspect'; END IF;
 -- Require the exact reviewed privilege set; do not silently adapt on drift.
 IF (SELECT count(*) FROM aclexplode(target_acl)) <> 20
  OR EXISTS(SELECT 1 FROM aclexplode(target_acl) g
   WHERE g.grantor <> 'postgres'::regrole::oid OR g.is_grantable
    OR NOT ((g.grantee='postgres'::regrole::oid AND g.privilege_type=ANY(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']))
     OR (g.grantee IN ('anon'::regrole::oid,'authenticated'::regrole::oid,'service_role'::regrole::oid)
      AND g.privilege_type=ANY(ARRAY['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'])))) THEN
  RAISE EXCEPTION 'Reviewed postgres/public default ACL changed; re-review';
 END IF;
 -- A per-schema revoke cannot remove global or inherited grants.
 FOREACH app_role IN ARRAY ARRAY['anon','authenticated'] LOOP
  IF EXISTS(SELECT 1 FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) g
   WHERE d.defaclrole='postgres'::regrole::oid AND d.defaclnamespace=0 AND d.defaclobjtype='r'
    AND g.privilege_type='TRUNCATE'
    AND CASE WHEN g.grantee=0 THEN true ELSE pg_has_role(app_role::name,g.grantee,'USAGE') END) THEN
   RAISE EXCEPTION 'Global/inherited future TRUNCATE source for %; re-review',app_role;
  END IF;
 END LOOP;
 SELECT jsonb_agg(to_jsonb(g) ORDER BY g.grantor,g.grantee,g.privilege_type,g.is_grantable)
 INTO expected_acl FROM aclexplode(target_acl) g
 WHERE NOT (g.grantee IN ('anon'::regrole::oid,'authenticated'::regrole::oid) AND g.privilege_type='TRUNCATE');
 SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.oid),'[]'::jsonb) INTO other_defaults
 FROM pg_default_acl d WHERE NOT (defaclrole='postgres'::regrole::oid
  AND defaclnamespace='public'::regnamespace::oid AND defaclobjtype='r');

 ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE ON TABLES FROM anon, authenticated RESTRICT;

 SELECT jsonb_agg(to_jsonb(g) ORDER BY g.grantor,g.grantee,g.privilege_type,g.is_grantable)
 INTO actual_acl FROM pg_default_acl d CROSS JOIN LATERAL aclexplode(d.defaclacl) g
 WHERE d.defaclrole='postgres'::regrole::oid AND d.defaclnamespace='public'::regnamespace::oid AND d.defaclobjtype='r';
 SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.oid),'[]'::jsonb) INTO remaining_defaults
 FROM pg_default_acl d WHERE NOT (defaclrole='postgres'::regrole::oid
  AND defaclnamespace='public'::regnamespace::oid AND defaclobjtype='r');
 IF actual_acl IS DISTINCT FROM expected_acl OR remaining_defaults IS DISTINCT FROM other_defaults THEN
  RAISE EXCEPTION 'Unexpected default ACL delta; rollback';
 END IF;
END;
$correction$;
COMMIT;
-- After commit: independently compare full ACL/default/membership captures.
-- Do NOT create a test table or execute TRUNCATE without separate approval.
-- No automatic inverse: restoring these defaults knowingly reopens this risk.
