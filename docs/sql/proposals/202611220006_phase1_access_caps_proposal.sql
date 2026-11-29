-- PROPOSED / NOT EXECUTED. Staging nsazrpclkscyzicgmrif only.
-- AFTER approved revised baseline fidelity/C1 and approved 004 verification.
-- Never replay 005 or patch 001/002. No new tables, data or role changes.
-- Independently verify endpoint; stage_target_ref is only an attestation.
-- Adds three RESTRICTIVE policies; preserves original permissive policies.
-- New policy inventory requires re-review of later commerce fingerprint/holds.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SET LOCAL search_path = pg_catalog;

DO $preconditions$
DECLARE
  target text;
  target_oid oid;
  app_role text;
  has_rows boolean;
BEGIN
  IF current_user <> 'postgres' OR session_user <> 'postgres'
     OR current_setting('samanvay.stage_target_ref', true)
        IS DISTINCT FROM 'nsazrpclkscyzicgmrif'
     OR current_setting('server_version_num')::int NOT BETWEEN 170000 AND 179999 THEN
    RAISE EXCEPTION 'Verified staging postgres PG17 session required';
  END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_class
      WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p')) <> 14
     OR (SELECT count(*) FROM pg_catalog.pg_policies WHERE schemaname='public') <> 48
     OR to_regnamespace('step120_private') IS NOT NULL THEN
    RAISE EXCEPTION 'Expected reviewed pre-commerce baseline missing or drifted';
  END IF;
  IF EXISTS(SELECT 1 FROM pg_catalog.pg_roles
            WHERE rolname IN ('anon','authenticated')
              AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb))
     OR EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members
               WHERE member IN ('anon'::regrole::oid,'authenticated'::regrole::oid)) THEN
    RAISE EXCEPTION 'Unexpected application role or membership';
  END IF;
  IF NOT (
    SELECT count(*)=18 AND coalesce(bool_and(
      g.grantor='postgres'::regrole::oid AND NOT g.is_grantable AND (
        (g.grantee='postgres'::regrole::oid AND g.privilege_type=ANY(ARRAY[
          'SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']))
        OR (g.grantee IN ('anon'::regrole::oid,'authenticated'::regrole::oid)
            AND g.privilege_type=ANY(ARRAY['REFERENCES','TRIGGER','MAINTAIN']))
        OR (g.grantee='service_role'::regrole::oid
            AND g.privilege_type=ANY(ARRAY['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']))
      )),false)
    FROM pg_catalog.pg_default_acl d
    CROSS JOIN LATERAL pg_catalog.aclexplode(d.defaclacl) g
    WHERE d.defaclrole='postgres'::regrole::oid
      AND d.defaclnamespace='public'::regnamespace::oid AND d.defaclobjtype='r'
  ) THEN
    RAISE EXCEPTION 'Expected post-005 default ACL drifted; do not replay 005';
  END IF;
  FOR target_oid IN SELECT oid FROM pg_catalog.pg_class
    WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p') LOOP
    IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_class
                  WHERE oid=target_oid AND relkind='r' AND relrowsecurity
                    AND relowner='postgres'::regrole::oid) THEN
      RAISE EXCEPTION 'Expected postgres-owned RLS table required';
    END IF;
    FOREACH app_role IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF pg_catalog.has_table_privilege(app_role::name,target_oid,'TRUNCATE') THEN
        RAISE EXCEPTION 'Complete and verify 004 before Phase 1 caps';
      END IF;
    END LOOP;
  END LOOP;
  -- Abort rather than replace a previous installation or silently accept drift.
  IF EXISTS(SELECT 1 FROM pg_catalog.pg_policies
             WHERE schemaname='public' AND policyname LIKE 'phase1_%') THEN
    RAISE EXCEPTION 'Phase 1 policy collision; inspect, do not replay';
  END IF;
  -- No fixtures/accounts are included in this deployment approval.
  IF EXISTS(SELECT 1 FROM auth.users) THEN
    RAISE EXCEPTION 'Existing Auth accounts require a separate deployment review';
  END IF;
  FOREACH target IN ARRAY ARRAY[
    'profiles','weddings','wedding_members','milestones','tasks',
    'task_dependencies','wedding_vendors','wedding_vendor_payments',
    'chat_messages','vendor_profiles','vendor_portfolio',
    'vendor_calendar_events','quotes','quote_payments'] LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I)',target)
      INTO STRICT has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'Expected empty application tables; inspect unexpected data';
    END IF;
  END LOOP;
END;
$preconditions$;

CREATE POLICY phase1_wedding_actor_cap ON public.weddings
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role IN ('couple','planner')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role IN ('couple','planner')
  ));

-- UI-disabled commerce is also closed to ordinary direct API requests.
-- These caps do not supply transactions/ledger semantics or authorize commerce.
CREATE POLICY phase1_quotes_hold ON public.quotes
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE POLICY phase1_quote_payments_hold ON public.quote_payments
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

COMMIT;
-- Requires independent catalog comparison and ordinary-user negative tests.
-- Does not revoke service_role/postgres bypass privileges, add permissive access,
-- alter default ACLs, configure Auth/Storage or provide a general rollback script.
