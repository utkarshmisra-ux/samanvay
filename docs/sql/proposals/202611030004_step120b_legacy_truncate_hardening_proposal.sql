-- REVIEW PROPOSAL ONLY: NOT EXECUTED. Outside automatic migration directories.
-- Independent privilege hardening, NOT the Step 120 commerce migration.
-- Apply only after approval, fresh ACL export and maintenance review as postgres.
-- Manual order: this hardening -> fresh reviewed baseline -> commerce proposal.
-- Filename ordering is not execution approval or automatic migration ordering.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

DO $preflight$
DECLARE target text; app_role text; relation_oid oid;
BEGIN
 IF current_user<>'postgres' THEN
   RAISE EXCEPTION 'Reviewed postgres deployment required'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname IN ('anon','authenticated') AND (rolsuper OR rolbypassrls OR rolcreaterole)) THEN
   RAISE EXCEPTION 'Application role privilege drift: inspect before revoking'; END IF;
 IF EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members WHERE member IN ('anon'::regrole::oid,'authenticated'::regrole::oid)) THEN
   RAISE EXCEPTION 'Application role membership changed: inspect inherited and SET ROLE paths'; END IF;
 FOREACH target IN ARRAY ARRAY['chat_messages','milestones','profiles','quote_payments','quotes','task_dependencies','tasks','wedding_members','wedding_vendor_payments','wedding_vendors','weddings'] LOOP
   relation_oid:=pg_catalog.to_regclass(format('public.%I',target));
   IF relation_oid IS NULL OR NOT EXISTS(SELECT 1 FROM pg_catalog.pg_class c WHERE c.oid=relation_oid AND c.relkind='r' AND c.relowner='postgres'::regrole::oid AND c.relrowsecurity) THEN
     RAISE EXCEPTION 'Expected postgres-owned RLS base table missing: %',target; END IF;
   -- The reviewed baseline has exactly these four direct TRUNCATE grantees,
   -- postgres as grantor, no PUBLIC grant and no downstream grant option.
   -- Stop on drift rather than changing a broader/shared source or using CASCADE.
   IF EXISTS(SELECT 1 FROM pg_catalog.pg_class c CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))) g
      WHERE c.oid=relation_oid AND g.privilege_type='TRUNCATE' AND
       (g.grantee NOT IN ('postgres'::regrole::oid,'service_role'::regrole::oid,'anon'::regrole::oid,'authenticated'::regrole::oid)
        OR g.grantor<>'postgres'::regrole::oid OR g.is_grantable)) THEN
     RAISE EXCEPTION 'TRUNCATE grant source/options drift on %; inspect fresh ACL backup',target; END IF;
   IF NOT pg_catalog.has_table_privilege('postgres',relation_oid,'TRUNCATE') OR NOT pg_catalog.has_table_privilege('service_role',relation_oid,'TRUNCATE') THEN
     RAISE EXCEPTION 'Reviewed maintenance privilege missing on %',target; END IF;
   FOREACH app_role IN ARRAY ARRAY['anon','authenticated'] LOOP
     IF EXISTS(SELECT 1 FROM pg_catalog.pg_class c CROSS JOIN LATERAL pg_catalog.aclexplode(coalesce(c.relacl,pg_catalog.acldefault('r',c.relowner))) g
       WHERE c.oid=relation_oid AND g.privilege_type='TRUNCATE'
         AND g.grantee NOT IN ('anon'::regrole::oid,'authenticated'::regrole::oid)
         AND CASE WHEN g.grantee=0 THEN true ELSE pg_catalog.pg_has_role(app_role::name,g.grantee,'USAGE') END) THEN
       RAISE EXCEPTION 'Unexpected PUBLIC/inherited TRUNCATE source for % on %',app_role,target; END IF;
   END LOOP;
 END LOOP;
END;
$preflight$;

-- Only these 22 direct application-role privileges are removed. RESTRICT avoids
-- a cascading revoke; SELECT/INSERT/UPDATE/DELETE and all other rights stay intact.
REVOKE TRUNCATE ON TABLE
 public.chat_messages,
 public.milestones,
 public.profiles,
 public.quote_payments,
 public.quotes,
 public.task_dependencies,
 public.tasks,
 public.wedding_members,
 public.wedding_vendor_payments,
 public.wedding_vendors,
 public.weddings
FROM anon, authenticated RESTRICT;

DO $postflight$
DECLARE target text; app_role text; relation_oid oid;
BEGIN
 FOREACH target IN ARRAY ARRAY['chat_messages','milestones','profiles','quote_payments','quotes','task_dependencies','tasks','wedding_members','wedding_vendor_payments','wedding_vendors','weddings'] LOOP
   relation_oid:=pg_catalog.to_regclass(format('public.%I',target));
   FOREACH app_role IN ARRAY ARRAY['anon','authenticated'] LOOP
     IF pg_catalog.has_table_privilege(app_role::name,relation_oid,'TRUNCATE') THEN
       RAISE EXCEPTION 'Effective TRUNCATE remains for % on %; rollback and inspect source',app_role,target; END IF;
   END LOOP;
   IF NOT pg_catalog.has_table_privilege('postgres',relation_oid,'TRUNCATE') OR NOT pg_catalog.has_table_privilege('service_role',relation_oid,'TRUNCATE') THEN
     RAISE EXCEPTION 'Maintenance privileges changed on %; rollback',target; END IF;
 END LOOP;
END;
$postflight$;
COMMIT;
